-- name: CreateFile :one
INSERT INTO files (
    id, owner_id, storage_key, original_name, mime, kind, size_bytes, status
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, 'pending'
)
RETURNING *;

-- name: GetFileByID :one
SELECT * FROM files WHERE id = $1;

-- name: UpdateFileStatus :one
-- $2 出现两次：赋给 enum 列、又与字面量比较。必须显式写成同一个
-- file_status 类型，否则 PostgreSQL 会从两处推断出不同类型
-- （enum 与 text），参数化查询直接报 42P08。
UPDATE files
SET status       = sqlc.arg('status')::file_status,
    error_reason = sqlc.narg('error_reason'),
    page_count   = COALESCE(sqlc.narg('page_count')::integer, page_count),
    cover_key    = COALESCE(sqlc.narg('cover_key'), cover_key),
    ready_at     = CASE WHEN sqlc.arg('status')::file_status = 'ready'::file_status
                        THEN now() ELSE ready_at END
WHERE id = sqlc.arg('id')
RETURNING *;

-- name: MarkFileUploaded :one
-- 幂等：只有 pending / uploading 能进入 uploaded；重复调用返回 0 行。
UPDATE files
SET status     = 'uploaded',
    size_bytes = $2
WHERE id = $1 AND status IN ('pending', 'uploading')
RETURNING *;

-- name: MarkFileTranscoding :one
UPDATE files
SET status       = 'transcoding',
    error_reason = NULL
WHERE id = $1 AND status IN ('uploaded', 'failed')
RETURNING *;

-- name: MarkFileReady :one
UPDATE files
SET status    = 'ready',
    page_count  = $2,
    cover_key   = $3,
    ready_at    = now()
WHERE id = $1 AND status = 'transcoding'
RETURNING *;

-- name: MarkFileFailed :one
UPDATE files
SET status       = 'failed',
    error_reason = $2,
    retry_count  = retry_count + 1
WHERE id = $1 AND status = 'transcoding'
RETURNING *;

-- name: InsertFilePage :exec
INSERT INTO file_pages (file_id, page_no, image_key, width, height, text_chars)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (file_id, page_no) DO UPDATE
SET image_key = EXCLUDED.image_key,
    width     = EXCLUDED.width,
    height    = EXCLUDED.height;

-- name: ListFilePages :many
SELECT * FROM file_pages
WHERE file_id = $1
ORDER BY page_no
LIMIT $2 OFFSET $3;

-- name: CountFilePages :one
SELECT count(*) FROM file_pages WHERE file_id = $1;

-- name: SetFileTextLayerKey :exec
-- 记录文本层的对象存储 key（text-layer/{fileId}.txt），供检索与后续调试使用。
-- 扫描版 PDF 提取不到文本时保持 NULL，与「未提取」区分不开是有意的：
-- 两者对下游都是「没有可用文本」。
UPDATE files SET text_layer_key = $2 WHERE id = $1;

-- name: GetPaperForFile :one
-- 找出引用了该文件的论文：PDF 文本层要并进论文索引（PRD S-04），
-- 而不是作为独立实体出现在结果里。
-- 返回 0 行表示文件还没有关联论文。
SELECT p.id AS paper_id, p.title, p.abstract
FROM papers p
WHERE p.pdf_file_id = $1
LIMIT 1;

-- name: FileLinkedToPublicPost :one
-- 判断文件是否被某条公开帖子引用——这是「他人能否查看该文件」的依据。
--
-- 帖子附件是公开可见的：别人在信息流里看到帖子，就该能预览其中的图片与
-- 文档。只放行「上传者本人」和「论文 PDF」是不够的，帖子附件会被误判成
-- 无权访问，表现为「预览加载失败：文件不存在」。
--
-- 过滤条件与 ListPostAttachments 保持一致：
--   deleted_at IS NULL          已删除的帖子不再授予访问权
--   status NOT IN ('failed','rejected')  半成品文件对读者没有意义
SELECT EXISTS (
    SELECT 1
    FROM post_attachments pa
    JOIN posts p ON p.id = pa.post_id
    JOIN files f ON f.id = pa.file_id
    WHERE pa.file_id = $1
      AND p.deleted_at IS NULL
      AND f.status NOT IN ('failed', 'rejected')
) AS linked;
