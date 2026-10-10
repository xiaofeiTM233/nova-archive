import { cn } from '@/lib/cn'

/** 心链联系人行：头像 + 名字 + 预览（选中态为蓝底白字胶囊卡）。可传 onClick 变为可点。 */
export function ContactRow(props: {
  name: string
  preview?: string
  hue?: string
  badge?: number
  pinned?: boolean
  active?: boolean
  onClick?: () => void
}) {
  return (
    <div
      onClick={props.onClick}
      role={props.onClick !== undefined ? 'button' : undefined}
      tabIndex={props.onClick !== undefined ? 0 : undefined}
      onKeyDown={
        props.onClick !== undefined
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') props.onClick?.()
            }
          : undefined
      }
      className={cn(
        'flex items-center gap-2.5 rounded-pill px-2.5 py-2 transition-colors',
        props.active ? 'bg-ss-primary text-white shadow-game' : 'hover:bg-white/70',
        props.onClick !== undefined && 'cursor-pointer',
      )}
    >
      <span className="relative shrink-0">
        <span
          className="block size-10 rounded-pill border-2 border-white shadow-game"
          style={{ background: props.hue ?? 'linear-gradient(135deg,#b7cdf1,#5d86d6)' }}
          aria-hidden
        />
        {props.badge !== undefined && (
          <span className="absolute -right-1 -top-1 grid min-w-4.5 place-items-center rounded-pill bg-ss-pink px-1 text-10px font-bold leading-4.5 text-white">
            {props.badge}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-sm font-semibold',
            props.active ? 'text-white' : 'text-ss-ink-strong',
          )}
        >
          {props.name}
        </span>
        {props.preview !== undefined && props.preview !== '' && (
          <span
            className={cn(
              'block truncate text-xs',
              props.active ? 'text-white/80' : 'text-ss-ink-faint',
            )}
          >
            {props.preview}
          </span>
        )}
      </span>
      {props.pinned && (
        <span
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-pill',
            props.active ? 'bg-white/25 text-white' : 'bg-ss-primary text-white',
          )}
          aria-hidden
        >
          <svg viewBox="0 0 24 24" className="size-3.5">
            <path d="M14 3l7 7-4 1-4 6-2-2-6 4 4-6-2-2 6-4Z" fill="currentColor" />
          </svg>
        </span>
      )}
    </div>
  )
}
