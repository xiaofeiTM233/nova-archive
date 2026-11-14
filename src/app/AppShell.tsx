/**
 * 全站外壳：顶部导航 + 主内容容器 + 页脚。
 *
 * 布局重制说明（2026-10）：
 * - 顶栏分三段：品牌区（固定宽 + 竖线分隔）| 一级导航（弹性）| 状态点 + 溢出菜单 + 移动抽屉；
 * - 断点：≥lg 七项全展开 / md 缩为四项 / <md 全收进 ☰ 抽屉；
 * - 选中态为底部青色下划线（不再用 9 个白底胶囊并排）。
 * 导航细节见 `./SiteNav.tsx`；本文件只负责排布。
 *
 * ⚠️ 本次只改外壳。`main` 容器宽度（max-w-6xl）保持不变——
 * 线路图页的全宽画布依赖它，改动会连带影响页面内部布局。
 */
import { useEffect } from 'react'

import { BUILTIN_PREFIX, useDataSourceStore } from '@/core/store/data-source-store'
import { LG_SLOT, MD_SLOT, NAV_ITEMS } from './nav-items'
import { MobileNav, NavItem, OverflowMenu, SiteBrand, SourceStatusDot } from './SiteNav'

export function AppShell({ children }: { children: React.ReactNode }) {
  // 启动时自动重连上次的数据源（激活状态不持久化，只记 url / `builtin:<id>`）；
  // 失败静默——各页会显示具体错误。
  const lastActive = useDataSourceStore((s) => s.lastActive)
  const status = useDataSourceStore((s) => s.status)
  useEffect(() => {
    if (status !== 'idle' || lastActive === null) return
    const store = useDataSourceStore.getState()
    const go = lastActive.startsWith(BUILTIN_PREFIX)
      ? store.activateBuiltin(lastActive.slice(BUILTIN_PREFIX.length))
      : store.activateRemote(lastActive)
    void go.catch(() => {})
  }, [status, lastActive])

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ss-deep/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <SiteBrand />

          {/* 一级导航：md 档 4 项，lg 档补足 7 项；<md 整体隐藏（走抽屉） */}
          <nav className="hidden flex-1 items-center gap-0.5 md:flex">
            {MD_SLOT.primary.map((item) => (
              <NavItem key={item.to} item={item} />
            ))}
            {LG_SLOT.primary
              .filter((i) => i.keepOnTablet !== true)
              .map((item) => (
                <NavItem key={item.to} item={item} className="hidden lg:flex" />
              ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <SourceStatusDot />
            {/* 溢出菜单：md 档收纳「主线/线路图/搜索/风格/设置」，lg 档只收「风格/设置」 */}
            <span className="hidden md:block">
              <OverflowMenu lgItems={LG_SLOT.overflow} mdItems={MD_SLOT.overflow} />
            </span>
            <MobileNav items={NAV_ITEMS} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>

      <footer className="border-t border-white/10 px-4 py-3 text-center text-10px leading-relaxed text-white/45">
        <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
          <span>非官方粉丝工具</span>
          <span className="hidden sm:inline">·</span>
          <span>软件不内置任何游戏数据</span>
          <span className="hidden sm:inline">·</span>
          <span>数据完全外置</span>
          <span className="hidden sm:inline">·</span>
          <span>版权归原权利方所有</span>
        </span>
      </footer>
    </div>
  )
}
