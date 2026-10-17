import { useState } from 'react'

import { cn } from '@/lib/cn'

/**
 * 圆形头像：有素材 URL 时显示真实头像图，加载失败或无素材回退渐变色块。
 * 对应游戏心链对话的头像位（联系人 / 发送者 / 玩家）。
 */
export function ChatAvatar(props: {
  url?: string | null
  hue?: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if (props.url !== undefined && props.url !== null && !failed) {
    return (
      <img
        src={props.url}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={cn('rounded-pill border-2 border-white object-cover shadow-game', props.className)}
      />
    )
  }
  return (
    <span
      className={cn('block rounded-pill border-2 border-white shadow-game', props.className)}
      style={{ background: props.hue ?? 'linear-gradient(135deg,#7fd8a8,#3f9e6b)' }}
      aria-hidden
    />
  )
}

/**
 * 聊天气泡：收到=白底蓝字，发出=蓝底白字（对应游戏心链对话）。群聊时显示发送者名。
 * `showAvatar=false` 时占位等宽元素（不卸载）—— 连续同发送者的消息按 run 分组时，
 * 后到的消息会让前一条的头像消失，插图位置必须是稳定占位，否则气泡会横向跳动。
 * `tail=false` 用于游戏实机样式（实机气泡为大圆角矩形、无小尾巴）。
 */
export function ChatBubble(props: {
  side: 'recv' | 'send'
  text: string
  avatarHue?: string
  avatarUrl?: string | null
  showAvatar?: boolean
  /** 群聊发送者名（显示在气泡上方小字） */
  senderName?: string
  /** 是否渲染气泡小尾巴（默认 true；心链按游戏实机传 false） */
  tail?: boolean
}) {
  const recv = props.side === 'recv'
  const withAvatar = props.showAvatar !== false
  const tail = props.tail !== false
  return (
    <div className={cn('flex items-end gap-2', recv ? 'justify-start' : 'justify-end')}>
      {recv && (
        withAvatar ? (
          <ChatAvatar url={props.avatarUrl} hue={props.avatarHue} className="size-9 shrink-0" />
        ) : (
          <span className="size-9 shrink-0" aria-hidden />
        )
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
            recv ? 'rounded-bubble bg-white text-ss-ink' : 'rounded-bubble bg-ss-primary text-white',
            tail && (recv ? 'rounded-bl-sm' : 'rounded-br-sm'),
          )}
        >
          {tail && (
            <span
              className={cn(
                'absolute bottom-0 size-3 rotate-45 rounded-[2px]',
                recv ? '-left-1 bg-white' : '-right-1 bg-ss-primary',
              )}
              aria-hidden
            />
          )}
          {props.text}
        </div>
      </div>
      {!recv && (
        withAvatar ? (
          <ChatAvatar
            url={props.avatarUrl}
            className="size-9 shrink-0"
            hue="linear-gradient(135deg,#9db9e8,#4a72c9)"
          />
        ) : (
          <span className="size-9 shrink-0" aria-hidden />
        )
      )}
    </div>
  )
}
