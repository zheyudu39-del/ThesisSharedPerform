"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { NotificationBell } from "@/components/NotificationBell";
import { usePresence } from "@/components/motion";

/**
 * 站点顶栏：品牌字标 + 主导航 + 登录态。
 * 印字方块是「墨与印」的视觉锚点，全站唯一固定出现的高饱和色。
 */
export function SiteHeader() {
  const { status, user, signOut } = useAuth();
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);
  // 菜单关闭时先播退场再卸载，与用户菜单同一套节奏。
  const nav = usePresence(navOpen, 100);
  // 登出失败提示（CSRF 失效或网络错误时会话可能仍有效）。
  const [signOutError, setSignOutError] = useState<string | null>(null);

  // 展开时监听 Esc / 点击外部关闭；点击导航链接后由 onClick 显式收起。
  useEffect(() => {
    if (!navOpen) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest("[data-mobile-nav]")) setNavOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setNavOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [navOpen]);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/88 backdrop-blur-md">
      <div className="mx-auto flex h-[60px] max-w-page items-center gap-3 px-4 sm:gap-6 sm:px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-6 place-items-center rounded-[3px] bg-seal font-display text-[13px] font-semibold text-white shadow-[inset_0_0_0_2px_rgba(255,255,255,0.24)]">
            印
          </span>
          <span className="font-display text-[1.05rem] font-semibold tracking-tight sm:text-[1.1rem]">
            Thesis Shared
          </span>
        </Link>

        <nav className="hidden items-center gap-1 text-sm text-ink-2 sm:flex">
          <Link href="/" className="rounded-[6px] px-3 py-1.5 hover:bg-surface-2 hover:text-ink">
            关注流
          </Link>
          <Link
            href="/collections"
            className="rounded-[6px] px-3 py-1.5 hover:bg-surface-2 hover:text-ink"
          >
            精选
          </Link>
          <Link
            href="/papers"
            className="rounded-[6px] px-3 py-1.5 hover:bg-surface-2 hover:text-ink"
          >
            论文库
          </Link>
          <Link
            href="/groups"
            className="rounded-[6px] px-3 py-1.5 hover:bg-surface-2 hover:text-ink"
          >
            群组
          </Link>
          <Link
            href="/search"
            className="rounded-[6px] px-3 py-1.5 hover:bg-surface-2 hover:text-ink"
          >
            搜索
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {/* 手机端导航收起，搜索仍需可达：单独留一个图标入口。 */}
          <Link
            href="/search"
            aria-label="搜索"
            className="grid size-9 place-items-center rounded-[6px] text-ink-2 hover:bg-surface-2 hover:text-ink sm:hidden"
          >
            <SearchIcon />
          </Link>

          {/* 汉堡菜单：手机端展开主导航，避免只剩一个搜索图标找不到路。 */}
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={navOpen}
            aria-label={navOpen ? "关闭导航" : "打开导航"}
            className="grid size-9 place-items-center rounded-[6px] text-ink-2 hover:bg-surface-2 hover:text-ink sm:hidden"
          >
            {navOpen ? <CloseIcon /> : <MenuIcon />}
          </button>

          {status === "loading" && (
            // 骨架：与服务端首帧一致，避免 hydration 闪烁。
            <span className="h-8 w-24 animate-pulse rounded-[6px] bg-surface-2" aria-hidden />
          )}

          {status === "anonymous" && (
            <>
              <Link
                href="/login"
                className="rounded-[6px] px-3 py-1.5 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                登录
              </Link>
              <Link
                href="/register"
                className="rounded-[6px] bg-seal px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-seal-deep"
              >
                注册
              </Link>
            </>
          )}

          {/* 铃铛放在用户菜单左侧；未登录时自身返回 null。 */}
          <NotificationBell />

          {status === "authenticated" && user && (
            <UserMenu
              name={user.name}
              handle={user.handle}
              isAdmin={user.role === "admin"}
              onSignOut={async () => {
                try {
                  await signOut();
                  router.push("/");
                } catch {
                  // 退出未完成（CSRF 失败或网络错误）：会话可能仍然有效。
                  // 提示用户重试，而不是假装已退出。
                  setSignOutError("退出未完成，请重试。");
                  window.setTimeout(() => setSignOutError(null), 5000);
                }
              }}
            />
          )}
        </div>
      </div>

      {/* 登出失败提示：贴在顶栏下方，几秒后自动收起。 */}
      {signOutError && (
        <div className="border-t border-danger/30 bg-danger-wash px-4 py-1.5 text-center text-[0.8rem] text-danger">
          {signOutError}
        </div>
      )}

      {/* 移动端导航抽屉：全屏覆盖，点任意链接后收起。 */}
      {nav.mounted && (
        <div
          data-mobile-nav
          className={`fixed inset-0 top-[60px] z-30 flex flex-col border-t border-line bg-paper sm:hidden ${
            nav.closing ? "anim-leave-fade" : "anim-fade"
          }`}
        >
          <nav className="flex flex-col gap-1 px-4 py-4" aria-label="移动端导航">
            {[
              { href: "/", label: "关注流" },
              { href: "/collections", label: "精选" },
              { href: "/papers", label: "论文库" },
              { href: "/groups", label: "群组" },
              { href: "/search", label: "搜索" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setNavOpen(false)}
                className="rounded-[8px] px-3 py-3 text-[1rem] font-medium text-ink hover:bg-surface-2"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-line px-4 py-4">
            {status === "anonymous" ? (
              <div className="flex flex-col gap-2">
                <Link
                  href="/login"
                  onClick={() => setNavOpen(false)}
                  className="rounded-[8px] bg-seal px-4 py-2.5 text-center text-[0.95rem] font-semibold text-white hover:bg-seal-deep"
                >
                  登录
                </Link>
                <Link
                  href="/register"
                  onClick={() => setNavOpen(false)}
                  className="rounded-[8px] border border-line-strong px-4 py-2.5 text-center text-[0.95rem] font-semibold text-ink hover:border-ink-3"
                >
                  注册
                </Link>
              </div>
            ) : (
              user && (
                <Link
                  href={`/u/${encodeURIComponent(user.handle)}`}
                  onClick={() => setNavOpen(false)}
                  className="flex items-center gap-2.5 rounded-[8px] px-3 py-2.5 hover:bg-surface-2"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-ink font-display text-[14px] text-paper">
                    {[...user.name][0] ?? "?"}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.92rem] font-semibold text-ink">
                      {user.name}
                    </span>
                    <span className="block truncate font-mono text-[0.72rem] text-ink-3">
                      @{user.handle}
                    </span>
                  </span>
                </Link>
              )
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className="size-[18px]"
      aria-hidden
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className="size-[18px]"
      aria-hidden
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className="size-[18px]"
      aria-hidden
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function UserMenu({
  name,
  handle,
  isAdmin,
  onSignOut,
}: {
  name: string;
  handle: string;
  /** 运营入口只在角色为 admin 时展示；真正的授权仍在服务端。 */
  isAdmin: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // 菜单关闭时先播 100ms 退场再卸载，避免硬切。
  const menu = usePresence(open, 100);

  // 点击外部或按 Esc 关闭菜单。
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent | TouchEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const initial = [...name][0] ?? "?";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-[6px] py-1 pr-2 pl-1 hover:bg-surface-2"
      >
        <span className="grid size-7 place-items-center rounded-full bg-ink font-display text-[13px] text-paper">
          {initial}
        </span>
        <span className="hidden max-w-[9rem] truncate text-sm text-ink sm:block">{name}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`size-3.5 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {menu.mounted && (
        <div
          role="menu"
          className={`absolute top-[calc(100%+6px)] right-0 z-30 w-56 overflow-hidden rounded-[12px] border border-line bg-surface shadow-[var(--shadow-2)] ${
            menu.closing ? "anim-leave-drop" : "anim-drop"
          }`}
        >
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <p className="truncate font-mono text-[0.72rem] text-ink-3">@{handle}</p>
          </div>
          <div className="flex flex-col p-1.5">
            <Link
              href={`/u/${handle}`}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="rounded-[6px] px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              个人主页
            </Link>
            {/* 收藏是个人入口：放用户菜单而不是主导航，避免占满公共导航。 */}
            <Link
              href="/bookmarks"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="rounded-[6px] px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              我的收藏
            </Link>
            {/* 运营后台入口：仅 admin 可见。页面本身不做安全边界，
                非 admin 直接访问也会被服务端 403 拦下。 */}
            {isAdmin && (
              <Link
                href="/admin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="rounded-[6px] px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                运营后台
              </Link>
            )}
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="rounded-[6px] px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              设置
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="rounded-[6px] px-3 py-2 text-left text-sm text-danger hover:bg-danger-wash"
            >
              退出登录
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
