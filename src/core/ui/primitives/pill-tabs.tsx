import { cn } from '@/lib/cn'

export interface PillTabItem<T extends string> {
  value: T
  label: string
}

/** 顶部胶囊选项卡（如 档案/语音/剧情）。 */
export function PillTabs<T extends string>(props: {
  items: Array<PillTabItem<T>>
  value: T
  onChange?: (v: T) => void
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2', props.className)}>
      {props.items.map((it) => (
        <button
          key={it.value}
          type="button"
          onClick={() => props.onChange?.(it.value)}
          className={cn(
            'rounded-pill px-5 py-1.5 text-sm transition-colors',
            it.value === props.value
              ? 'bg-ss-primary-deep font-medium text-white shadow-game'
              : 'bg-white/85 text-ss-primary hover:bg-white',
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}
