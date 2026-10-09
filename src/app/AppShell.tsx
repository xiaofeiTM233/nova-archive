import { NavLink } from 'react-router-dom'

import { cn } from '@/lib/cn'

const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/library', label: '档案库' },
  { to: '/reader', label: '阅读器' },
  { to: '/heartlink', label: '心链' },
  { to: '/search', label: '搜索' },
  { to: '/settings', label: '设置' },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-ss-border bg-ss-bg-deep/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <NavLink to="/" className="flex items-center gap-2">
            <span className="text-base font-semibold tracking-widest text-ss-accent">
              星塔档案
            </span>
            <span className="text-xs text-ss-text-faint">NOVA ARCHIVE</span>
          </NavLink>
          <nav className="flex flex-1 items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item && item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-game px-3 py-1.5 text-sm transition-colors',
                    isActive
                      ? 'bg-ss-bg-raised text-ss-accent'
                      : 'text-ss-text-dim hover:bg-ss-bg-panel hover:text-ss-text',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <footer className="border-t border-ss-border px-4 py-3 text-center text-xs text-ss-text-faint">
        非官方粉丝工具 · 软件不内置任何游戏数据 · 数据完全外置 · 版权归原权利方所有
      </footer>
    </div>
  )
}
