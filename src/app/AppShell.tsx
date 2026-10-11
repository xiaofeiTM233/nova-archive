import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'

import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { cn } from '@/lib/cn'

const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/library', label: '档案库' },
  { to: '/reader', label: '阅读器' },
  { to: '/heartlink', label: '心链' },
  { to: '/mainline', label: '主线剧情' },
  { to: '/graph', label: '线路图' },
  { to: '/search', label: '搜索' },
  { to: '/style', label: '风格' },
  { to: '/settings', label: '设置' },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
  // 启动时自动重连上次的远程数据源（激活状态不持久化，只记 url）；失败静默——各页会显示具体错误
  const lastActive = useDataSourceStore((s) => s.lastActive)
  const status = useDataSourceStore((s) => s.status)
  useEffect(() => {
    if (status === 'idle' && lastActive !== null) {
      useDataSourceStore.getState().activateRemote(lastActive).catch(() => {})
    }
  }, [status, lastActive])
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-white/15 bg-ss-deep/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <NavLink to="/" className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-widest text-ss-gold">星塔档案</span>
            <span className="text-xs text-white/50">NOVA ARCHIVE</span>
          </NavLink>
          <nav className="flex flex-1 items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item && item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-pill px-3 py-1.5 text-sm transition-colors',
                    isActive
                      ? 'bg-white font-medium text-ss-primary shadow-game'
                      : 'text-white/80 hover:bg-white/10 hover:text-white',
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
      <footer className="border-t border-white/15 px-4 py-3 text-center text-xs text-white/50">
        非官方粉丝工具 · 软件不内置任何游戏数据 · 数据完全外置 · 版权归原权利方所有
      </footer>
    </div>
  )
}
