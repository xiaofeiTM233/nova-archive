import { ChatAvatar } from '@/core/ui/primitives/chat-bubble'
import { cn } from '@/lib/cn'

/**
 * 心链联系人行：头像 + 名字 + 预览。
 * 选中态为蓝色渐变圆角卡（文字仍为深藏青，与游戏一致）+ 右端会话标记。
 */
export function ContactRow(props: {
  name: string
  preview?: string
  hue?: string
  avatarUrl?: string | null
  badge?: number
  pinned?: boolean
  active?: boolean
  /** 选中行右端的「会话进行中」圆形气泡标记 */
  showChatMark?: boolean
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
        'flex items-center gap-2.5 rounded-card px-2.5 py-2 transition-colors',
        props.active
          ? 'bg-gradient-to-br from-ss-primary to-ss-primary-deep'
          : 'hover:bg-white/70',
        props.onClick !== undefined && 'cursor-pointer',
      )}
    >
      <span className="relative shrink-0">
        <ChatAvatar
          url={props.avatarUrl}
          hue={props.hue}
          className="size-10"
        />
        {props.badge !== undefined && (
          <span className="absolute -left-1 -top-1 grid min-w-4.5 place-items-center rounded-[5px] bg-ss-primary px-1 text-10px font-bold leading-4.5 text-white ring-1 ring-white/60">
            {props.badge}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ss-ink-strong">
          {props.name}
        </span>
        {props.preview !== undefined && props.preview !== '' && (
          <span
            className={cn(
              'block truncate text-xs',
              props.active ? 'text-ss-ink' : 'text-ss-ink-faint',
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
      {props.showChatMark === true && (
        <span
          className="grid size-7 shrink-0 place-items-center rounded-pill bg-white text-ss-primary shadow-game"
          aria-hidden
        >
          <svg viewBox="0 0 24 24" fill="none" className="size-4">
            <path
              d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-7Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </div>
  )
}
