import { cn } from '@/lib/cn'

/** 聊天气泡：收到=白底蓝字，发出=蓝底白字（对应游戏心链对话）。群聊时显示发送者名。 */
export function ChatBubble(props: {
  side: 'recv' | 'send'
  text: string
  avatarHue?: string
  showAvatar?: boolean
  /** 群聊发送者名（显示在气泡上方小字） */
  senderName?: string
}) {
  const recv = props.side === 'recv'
  return (
    <div className={cn('flex items-end gap-2', recv ? 'justify-start' : 'justify-end')}>
      {recv && props.showAvatar !== false && (
        <span
          className="size-9 shrink-0 rounded-pill border-2 border-white shadow-game"
          style={{ background: props.avatarHue ?? 'linear-gradient(135deg,#7fd8a8,#3f9e6b)' }}
          aria-hidden
        />
      )}
      <div className={cn('max-w-[70%]', props.senderName !== undefined && 'space-y-0.5')}>
        {props.senderName !== undefined && (
          <p className={cn('px-1 text-10px text-ss-ink-faint', recv ? 'text-left' : 'text-right')}>
            {props.senderName}
          </p>
        )}
        <div
          className={cn(
            'relative px-3.5 py-2 text-sm leading-relaxed shadow-game animate-rise-in',
            recv
              ? 'rounded-game rounded-bl-sm bg-white text-ss-ink'
              : 'rounded-game rounded-br-sm bg-ss-primary text-white',
          )}
        >
          <span
            className={cn(
              'absolute bottom-0 size-3 rotate-45 rounded-[2px]',
              recv ? '-left-1 bg-white' : '-right-1 bg-ss-primary',
            )}
            aria-hidden
          />
          {props.text}
        </div>
      </div>
      {!recv && props.showAvatar !== false && (
        <span
          className="size-9 shrink-0 rounded-pill border-2 border-white shadow-game"
          style={{ background: 'linear-gradient(135deg,#9db9e8,#4a72c9)' }}
          aria-hidden
        />
      )}
    </div>
  )
}
