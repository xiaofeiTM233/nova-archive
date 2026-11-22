import { cn } from '@/lib/cn'

export interface SideTabItem<T extends string> {
  value: T
  label: string
}

/**
 * 侧栏选项卡：选中=深蓝斜切旗标，未选=白色胶囊（对应游戏侧栏）。
 * 原生是竖排定宽 `w-44`；窄屏要横排时由调用方用 `className` 覆盖成 `flex-row` + 横滑，
 * 所以每一项都带 `shrink-0` / `snap-start` / `whitespace-nowrap`，两种朝向都成立。
 */
export function SideTabs<T extends string>(props: {
  items: ReadonlyArray<SideTabItem<T>>
  value: T
  onChange?: (v: T) => void
  className?: string
  /** 导航语义标签（`aria-label`），缺省只靠可见文字 */
  ariaLabel?: string
}) {
  return (
    <nav
      aria-label={props.ariaLabel}
      className={cn('flex w-44 flex-col items-stretch gap-2.5', props.className)}
    >
      {props.items.map((it) => {
        const active = it.value === props.value
        return (
          <button
            key={it.value}
            type="button"
            aria-current={active ? 'true' : undefined}
            onClick={() => props.onChange?.(it.value)}
            className={cn(
              'shrink-0 snap-start whitespace-nowrap px-4 py-2.5 text-left text-sm font-semibold transition-colors',
              // 竖排时左缘被斜切吃掉一角，左侧多留 8px 才与右侧视觉等距
              'lg:pl-5 lg:pr-3',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-cyan',
              active
                ? 'rounded-r-pill bg-ss-primary-deep text-white shadow-game [transform:skewX(-8deg)]'
                : 'rounded-pill bg-white text-ss-primary-ink shadow-game hover:bg-ss-tint',
            )}
          >
            <span className={cn('block', active && '[transform:skewX(8deg)]')}>{it.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
