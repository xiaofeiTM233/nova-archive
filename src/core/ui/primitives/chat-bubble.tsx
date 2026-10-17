import { useState } from 'react'

import { uiSpriteStyle } from '@/core/ui/primitives/ui-sprite'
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
 *
 * 底图用游戏原生精灵（九宫格拉伸）：收到=白、发出=蓝；run 末条用带尾精灵、中间条用无尾精灵。
 * 尺寸由 `UI_SPRITE_SCALE` 统一控制（该系数同时决定圆角与内容内边距）。
 */
export function ChatBubble(props: {
  side: 'recv' | 'send'
  text: string
  avatarHue?: string
  avatarUrl?: string | null
  showAvatar?: boolean
  /** 群聊发送者名（显示在气泡上方小字） */
  senderName?: string
  /** 是否为该 run 的最后一条（决定用带尾精灵还是无尾精灵），默认 true */
  tail?: boolean
}) {
  const recv = props.side === 'recv'
  const withAvatar = props.showAvatar !== false
  const tail = props.tail !== false
  const sprite = recv
    ? tail
      ? 'db_avg_phone_chat_1'
      : 'db_avg_phone_chat_2'
    : tail
      ? 'db_phone_chat_1'
      : 'db_phone_chat_2'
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
            // 负边距把文字拉回贴近气泡边缘（九宫格的 border-width 已是大号内边距）
            '-mx-2 -my-2 text-sm leading-relaxed animate-rise-in',
            recv ? 'text-ss-ink' : 'text-white',
          )}
          style={uiSpriteStyle(sprite)}
        >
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
