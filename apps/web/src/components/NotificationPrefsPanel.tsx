"use client";

import { useEffect, useState } from "react";
import {
  getNotificationPrefs,
  updateNotificationPrefs,
  NOTIFICATION_LABEL,
  type NotificationPrefs,
  type NotificationType,
} from "@/lib/notifications";
import { AuthError } from "@/lib/auth";

/**
 * 通知偏好面板。
 *
 * 后端早已提供 GET/PATCH /notifications/prefs（mutedTypes + emailDigest），
 * 但此前前端没有任何入口——通知面板里的「通知偏好设置」链接指向 /settings，
 * 而设置页只渲染资料表单与 API Key，用户点进去找不到这项功能。
 *
 * 这里补上 UI，让那条链接真正可用。
 */

const ALL_TYPES = Object.keys(NOTIFICATION_LABEL) as NotificationType[];

const DIGEST_OPTIONS: { value: string; label: string; hint: string }[] = [
  { value: "daily", label: "每日摘要", hint: "每天一封，汇总当天未读通知" },
  { value: "weekly", label: "每周摘要", hint: "每周一封，减少打扰" },
  { value: "never", label: "不接收", hint: "只保留站内通知，不发邮件" },
];

export function NotificationPrefsPanel() {
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await getNotificationPrefs();
        if (!cancelled) setPrefs(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof AuthError ? err.message : "通知偏好加载失败。");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 成功提示几秒后自动收起。
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function save(next: { mutedTypes?: string[]; emailDigest?: string }) {
    if (saving || !prefs) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateNotificationPrefs(next);
      setPrefs(updated);
      setNotice("已保存");
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "保存失败，请稍后重试。");
    } finally {
      setSaving(false);
    }
  }

  function toggleMuted(type: NotificationType) {
    if (!prefs) return;
    const muted = prefs.mutedTypes.includes(type)
      ? prefs.mutedTypes.filter((t) => t !== type)
      : [...prefs.mutedTypes, type];
    // 乐观更新，失败由 save 里的错误提示兜底。
    setPrefs({ ...prefs, mutedTypes: muted });
    void save({ mutedTypes: muted });
  }

  if (loading) {
    return (
      <div className="rounded-[12px] border border-line bg-surface p-5 shadow-[var(--shadow-1)]">
        <div className="h-4 w-32 animate-pulse rounded-[3px] bg-surface-2" />
        <div className="mt-4 h-20 animate-pulse rounded-[6px] bg-surface-2" />
      </div>
    );
  }

  return (
    <section
      id="notification-prefs"
      className="rounded-[12px] border border-line bg-surface p-5 shadow-[var(--shadow-1)] sm:p-6"
    >
      <h2 className="font-display text-[1.1rem] font-semibold">通知偏好</h2>
      <p className="mt-1.5 text-[0.86rem] leading-relaxed text-ink-2">
        选择哪些类型的通知不打扰你。被静音的通知仍会记录，只是不再提示。
      </p>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-[6px] border border-danger/40 bg-danger-wash px-3 py-2 text-[0.82rem] text-danger"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mt-3 rounded-[6px] border border-good/40 bg-good-wash px-3 py-2 text-[0.82rem] text-good"
        >
          {notice}
        </p>
      )}

      <fieldset className="mt-5" disabled={saving}>
        <legend className="mb-2 font-mono text-[0.7rem] tracking-[0.1em] text-ink-3 uppercase">
          静音类型
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ALL_TYPES.map((type) => {
            const muted = prefs?.mutedTypes.includes(type) ?? false;
            return (
              <label
                key={type}
                className="flex cursor-pointer items-center gap-2.5 rounded-[6px] border border-line px-3 py-2.5 text-[0.86rem] hover:border-line-strong"
              >
                <input
                  type="checkbox"
                  checked={muted}
                  onChange={() => toggleMuted(type)}
                  className="size-4 accent-[var(--color-seal)]"
                />
                <span className="text-ink">{NOTIFICATION_LABEL[type]}</span>
                <span className="ml-auto font-mono text-[0.68rem] text-ink-3">
                  {muted ? "已静音" : "提醒"}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-6" disabled={saving}>
        <legend className="mb-2 font-mono text-[0.7rem] tracking-[0.1em] text-ink-3 uppercase">
          邮件摘要
        </legend>
        <div className="flex flex-col gap-2">
          {DIGEST_OPTIONS.map((opt) => {
            const active = prefs?.emailDigest === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-start gap-2.5 rounded-[6px] border px-3 py-2.5 hover:border-line-strong ${
                  active ? "border-seal bg-seal-wash/40" : "border-line"
                }`}
              >
                <input
                  type="radio"
                  name="emailDigest"
                  value={opt.value}
                  checked={active}
                  onChange={() => void save({ emailDigest: opt.value })}
                  className="mt-0.5 size-4 accent-[var(--color-seal)]"
                />
                <span className="min-w-0">
                  <span className="block text-[0.86rem] font-medium text-ink">{opt.label}</span>
                  <span className="block text-[0.78rem] text-ink-3">{opt.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </section>
  );
}
