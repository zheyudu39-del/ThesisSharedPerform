"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * 路由级错误边界。
 *
 * 没有它时，任何组件在 render 期间抛出的异常都会冒到根，
 * 生产环境直接显示 Next.js 默认的 "Application error" 白屏——
 * 用户既看不到发生了什么，也没有任何出路。
 *
 * 有了这个边界，异常被拦在页面层：显示一句人话 + 重试 + 回首页，
 * 其余导航与顶栏仍然可用。
 *
 * 说明：这里刻意不展示 error.message。生产构建会把它替换成
 * 泛化的 digest，展示出来只会让用户更困惑；真正的原因看服务端日志。
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // 上报到控制台，便于运营在浏览器里排查；生产环境不会有堆栈外泄。
    console.error("页面渲染出错:", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="mb-3 font-mono text-[0.72rem] tracking-[0.16em] text-danger uppercase">
        出错了 · Error
      </p>
      <h1 className="font-display text-[1.5rem] font-semibold sm:text-[1.8rem]">
        这个页面暂时无法显示
      </h1>
      <p className="mt-3 max-w-[46ch] text-[0.92rem] leading-relaxed text-ink-2">
        可能是内容加载失败或数据格式异常。可以重试一次，或返回首页继续浏览。
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-[6px] bg-seal px-4 py-2 text-[0.88rem] font-semibold text-white hover:bg-seal-deep"
        >
          重试
        </button>
        <Link
          href="/"
          className="rounded-[6px] border border-line-strong px-4 py-2 text-[0.88rem] font-semibold text-ink hover:border-ink-3"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}
