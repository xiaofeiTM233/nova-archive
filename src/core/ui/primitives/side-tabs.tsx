import { cn } from '@/lib/cn'

export interface SideTabItem<T extends string> {
  value: T
  label: string
}

/** 侧栏选项卡：选中=深蓝斜切旗标，未选=白色胶囊（对应游戏侧栏）。 */
export function SideTabs<T extends string>(props: {
  items: Array<SideTabItem<T>>
  value: T
  onChange?: (v: T) => void
  className?: string
}) {
  return (
    <nav className={cn('flex w-44 flex-col items-stretch gap-2.5', props.className)}>
      {props.items.map((it) => {
        const active = it.value === props.value
        return (
          <button
            key={it.value}
            type="button"
            onClick={() => props.onChange?.(it.value)}
            className={cn(
              'py-2.5 pl-5 pr-3 text-left text-sm font-semibold transition-colors',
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
