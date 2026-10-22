/**
 * 全站导航（AppShell 的外壳组件，不涉及任何页面内部布局）。
 *
 * 分三段：品牌区 | 一级导航 | 状态点 + 溢出菜单 + 移动端抽屉按钮。
 * 断点约定：
 * - ≥ lg(1024px)：一级导航 7 项全展开
 * - md(768–1023px)：一级导航缩为 4 项，其余进「⋯」
 * - < md(768px) ：导航整体收进 ☰ 抽屉
 *
 * 只用已有设计令牌（rounded-pill / shadow-game / ss-*），
 * 不新增 rounded-* / text-* / shadow-* 自定义类，故无需改 src/lib/cn.ts 的 twMerge 登记。
 */
import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutGrid, Menu, Sparkle, X } from 'lucide-react'

import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { AssetImage } from '@/core/ui/primitives/asset-image'
import { cn } from '@/lib/cn'
import { NAV_ITEMS, type NavItemDef } from './nav-items'

export type { NavItemDef }
/** 移动抽屉需要全量导航项；AppShell 也从这里取用。 */
export { NAV_ITEMS }

/* ------------------------------------------------------------------ */
/* 单条导航                                                            */
/* ------------------------------------------------------------------ */

/**
 * 底部青色下划线表示选中（替代早期 9 项并排时的「白底胶囊」，
 * 那样会形成 9 个白块、视觉噪音过重）。
 */
export function NavItem(props: { item: NavItemDef; className?: string; onClick?: () => void }) {
  const Icon = props.item.icon
  return (
    <NavLink
      to={props.item.to}
      end={props.item.end === true}
      onClick={props.onClick}
      className={({ isActive }) =>
        cn(
          'relative flex shrink-0 items-center gap-1.5 rounded-pill px-2.5 py-1.5 text-sm transition-colors',
          isActive
            ? 'font-medium text-white after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-pill after:bg-ss-cyan'
            : 'text-white/65 hover:bg-white/10 hover:text-white',
          props.className,
        )
      }
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="whitespace-nowrap">{props.item.label}</span>
    </NavLink>
  )
}

/* ------------------------------------------------------------------ */
/* 数据源状态点                                                        */
/* ------------------------------------------------------------------ */

const STATUS_META = {
  ready: { color: 'bg-emerald-400', glow: 'shadow-[0_0_6px_rgb(52_211_153/0.9)]', label: '数据源已连接' },
  loading: { color: 'bg-amber-400', glow: 'shadow-[0_0_6px_rgb(251_191_36/0.9)]', label: '数据源连接中' },
  error: { color: 'bg-ss-danger', glow: 'shadow-[0_0_6px_rgb(224_86_102/0.9)]', label: '数据源连接失败' },
  idle: { color: 'bg-white/30', glow: '', label: '尚未配置数据源' },
} as const

/** 顶栏右侧数据源状态点：绿=已连接 / 黄=连接中 / 红=失败 / 灰=未配置；点击进设置。 */
export function SourceStatusDot() {
  const status = useDataSourceStore((s) => s.status)
  const meta = STATUS_META[status]
  return (
    <NavLink
      to="/settings"
      title={meta.label}
      aria-label={meta.label}
      className="grid size-7 shrink-0 place-items-center rounded-pill transition-colors hover:bg-white/10"
    >
      <span className={cn('block size-2 rounded-pill', meta.color, meta.glow)} aria-hidden />
    </NavLink>
  )
}

/* ------------------------------------------------------------------ */
/* 溢出菜单                                                            */
/* ------------------------------------------------------------------ */

/**
 * 溢出菜单。`lgItems` / `mdItems` 分别对应两个宽度档：
 * 同一枚「⋯」按钮，面板内容随断点切换（CSS 控制哪一组可见），
 * 避免窄档溢出、宽档空占位。
 */
export function OverflowMenu(props: {
  lgItems: readonly NavItemDef[]
  mdItems: readonly NavItemDef[]
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const menuId = 'site-overflow-menu'

  // 点击外部 / Esc 关闭
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (wrapRef.current !== null && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="更多导航"
        title="更多"
        className={cn(
          'grid size-8 place-items-center rounded-pill transition-colors',
          open ? 'bg-white/15 text-white' : 'text-white/65 hover:bg-white/10 hover:text-white',
        )}
      >
        <LayoutGrid className="size-4" aria-hidden />
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute right-0 top-full z-40 mt-2 min-w-36 overflow-hidden rounded-game border border-white/15 bg-ss-deep-2/95 p-1 shadow-pop backdrop-blur"
        >
          {/* lg 档内容：仅「风格 / 设置」 */}
          <div className="hidden lg:block">
            {props.lgItems.map((item) => (
              <NavItem key={item.to} item={item} className="w-full" onClick={() => setOpen(false)} />
            ))}
          </div>
          {/* md 档内容：一级项剩余 + 「风格 / 设置」 */}
          <div className="lg:hidden">
            {props.mdItems.map((item) => (
              <NavItem key={item.to} item={item} className="w-full" onClick={() => setOpen(false)} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 移动端抽屉                                                          */
/* ------------------------------------------------------------------ */

/**
 * <md 时的导航抽屉：顶栏按钮 + 全宽下拉面板。
 * 遮蔽区点击、Esc、选中任一导航项都会关闭；关闭只是 setState，不触发路由。
 */
export function MobileNav(props: { items: readonly NavItemDef[] }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    // 抽屉打开时锁滚动，避免背景跟着滑
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? '关闭导航' : '打开导航'}
        className="grid size-8 shrink-0 place-items-center rounded-pill text-white/70 transition-colors hover:bg-white/10 hover:text-white md:hidden"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      {open && (
        <>
          {/* 遮罩：点击关闭 */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => setOpen(false)}
            className="fixed inset-0 top-14 z-20 cursor-default bg-black/40 md:hidden"
          />
          <nav className="absolute inset-x-0 top-full z-30 border-b border-white/10 bg-ss-deep/95 backdrop-blur-md md:hidden">
            <div className="mx-auto flex max-w-6xl flex-col gap-0.5 px-3 py-2">
              {props.items.map((item) => (
                <NavItem
                  key={item.to}
                  item={item}
                  className="w-full justify-start"
                  onClick={() => setOpen(false)}
                />
              ))}
            </div>
          </nav>
        </>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* 品牌                                                                */
/* ------------------------------------------------------------------ */

export function SiteBrand() {
  return (
    <NavLink
      to="/"
      className="flex shrink-0 items-center gap-2 border-r border-white/10 pr-4"
      aria-label="星塔档案首页"
    >
      <AssetImage
        name="zs_soldier_main_techtree"
        alt=""
        className="size-6 shrink-0 rounded-card"
        fallback={<Sparkle className="size-4 text-ss-cyan" aria-hidden />}
      />
      <span className="text-base font-bold tracking-widest text-ss-gold">星塔档案</span>
      <span className="hidden text-10px tracking-[0.2em] text-white/40 md:inline">NOVA ARCHIVE</span>
    </NavLink>
  )
}

/** 数据源状态点等均已导出；此处不再透出多余图标。 */
