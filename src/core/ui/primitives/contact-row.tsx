import { ChatAvatar } from '@/core/ui/primitives/chat-avatar'
import { cn } from '@/lib/cn'

/**
 * 心链联系人行：头像 + 名字 + 预览。
 * 选中态为蓝色渐变圆角卡（名字仍为深藏青、预览转浅色，与游戏一致）。
 * 头像左上角：当前会话行显示游戏的「正在聊天」橙色圆形三点标记，其余行显示章数徽章。
 */
export function ContactRow(props: {
  name: string
  preview?: string
  hue?: string
  avatarUrl?: string | null
  /** `avatarUrl` 加载失败时的备选（S 档缺图回退 XL 档） */
  avatarFallbackUrl?: string | null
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
        // 行高：py-2 → py-2.5，配合头像放大到 50px，整行更饱满
        'flex items-center gap-2.5 rounded-card px-2.5 py-2.5 transition-colors',
        props.active
          ? 'bg-gradient-to-br from-[#7aa8ee] to-[#4d7fd4]'
          : 'hover:bg-white/70',
        props.onClick !== undefined && 'cursor-pointer',
      )}
    >
      <span className="relative shrink-0">
        <ChatAvatar
          url={props.avatarUrl}
          fallbackUrl={props.avatarFallbackUrl}
          hue={props.hue}
          className="size-bubble-avatar"
        />
        {props.active ? (
          /* 正在进行中的会话：游戏原生的橙色圆形三点标记 */
          <span
            className="absolute -left-1 -top-1 grid size-4.5 place-items-center rounded-pill bg-ss-p-aur ring-1 ring-white/70"
            aria-hidden
          >
            <span className="flex gap-0.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-0.5 rounded-pill bg-white" />
              ))}
            </span>
          </span>
        ) : (
          props.badge !== undefined && (
            <span className="absolute -left-1 -top-1 grid min-w-4.5 place-items-center rounded-[5px] bg-ss-primary px-1 text-10px font-bold leading-4.5 text-white ring-1 ring-white/60">
              {props.badge}
            </span>
          )
        )}
      </span>
      <span className="min-w-0 flex-1">
        {/* 名字字号 = 气泡文字字号（实机实测两者一样大，≈19px@机宽438 → 本应用 16px） */}
        <span className="block truncate text-bubble font-semibold text-ss-ink-strong">
          {props.name}
        </span>
        {props.preview !== undefined && props.preview !== '' && (
          <span
            className={cn(
              'block truncate text-[13px] leading-snug',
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
