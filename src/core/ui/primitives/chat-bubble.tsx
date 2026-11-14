import { cn } from '@/lib/cn'

import { ChatAvatar } from '@/core/ui/primitives/chat-avatar'

/**
 * 聊天气泡 —— 规格全部取自实机截图 `imgs/SnowShot_2026-10-09_21-40-35-608.png`
 * （1282×752，机身 438px 宽；换算到本应用 375px 宽，系数 0.856）。
 *
 * | 项 | 实机 | 本应用 |
 * |---|---|---|
 * | 填充（收到） | `#F9F9F7` 暖白（非纯白） | 同 |
 * | 填充（发出） | `#4C74D3` | 同 |
 * | 文字（白底 / 蓝底） | `#264277` / `#F9F9F7` | 同 |
 * | 单行气泡高 | 49px | 42px |
 * | 圆角半径 | 12.5px（占高 26%） | 11px |
 * | 上下内边距 | 15px | 12.8px → `py-[13px]` |
 * | 左右内边距 | 8 / 7px | 6.8 / 6px → `px-1.5`（+ 下面 4px 视觉补偿） |
 * | 字号（墨迹 19px） | font-size ≈ 21.6px | 18px |
 * | 阴影 | 极轻的向下柔影 | `shadow-bubble` |
 *
 * 关键取舍（与早期实现的差别）：
 * - 圆角从 18px 收到 **11px**：实机是"圆角矩形"而不是"药丸"，18px 太圆；
 * - 去掉 `shadow-game`（0 4px 14px 的散影）改为 `shadow-bubble`（0 1px 3px 的贴地柔影）；
 * - 左右内边距明显小于上下（实机 8/7 vs 15/15），这是游戏排版的显著特征。
 *
 * `showAvatar=false` 时占位等宽元素（不卸载）—— 连续同发送者的消息按 run 分组时，
 * 后到的消息会让前一条的头像消失，插图位置必须是稳定占位，否则气泡会横向跳动。
 * `tail` 保留为可选（默认关闭）：实机气泡无尾巴，仅 run 末条有极小的圆角内收。
 */
export function ChatBubble(props: {
  side: 'recv' | 'send'
  text: string
  avatarHue?: string
  avatarUrl?: string | null
  /** `avatarUrl` 加载失败时的备选（S 档缺图回退 XL 档） */
  avatarFallbackUrl?: string | null
  /** 无头像图时的首字（主角无立绘，用首字占位） */
  avatarInitial?: string
  showAvatar?: boolean
  /** 群聊发送者名（显示在气泡上方小字） */
  senderName?: string
  /** run 末条：把靠头像那侧的底角收小（实机的细微特征），默认 true */
  tail?: boolean
}) {
  const recv = props.side === 'recv'
  const withAvatar = props.showAvatar !== false
  const tail = props.tail !== false
  return (
    <div className={cn('flex items-end gap-2', recv ? 'justify-start' : 'justify-end')}>
      {recv && (
        withAvatar ? (
          <ChatAvatar
            url={props.avatarUrl}
            fallbackUrl={props.avatarFallbackUrl}
            hue={props.avatarHue}
            className="size-bubble-avatar shrink-0"
          />
        ) : (
          <span className="size-bubble-avatar shrink-0" aria-hidden />
        )
      )}
      <div
        className={cn(
          'max-w-[78%]',
          props.senderName !== undefined && 'space-y-0.5',
        )}
      >
        {props.senderName !== undefined && (
          <p className={cn('px-1 text-10px text-ss-ink-faint', recv ? 'text-left' : 'text-right')}>
            {props.senderName}
          </p>
        )}
        <div
          className={cn(
            // 实机比例：单行高 42px = 字 18px + 上下 12px；左右内边距 7px（远小于上下）
            'relative rounded-bubble px-[18px] py-3 text-bubble font-medium shadow-bubble animate-rise-in',
            recv
              ? 'bg-ss-bubble-recv text-ss-bubble-ink'
              : 'bg-ss-bubble-send text-ss-bubble-recv',
            // run 末条：靠头像那侧的底角略收（实机特征，非小三角）
            tail && (recv ? 'rounded-bl-[5px]' : 'rounded-br-[5px]'),
          )}
        >
          {props.text}
        </div>
      </div>
      {!recv && (
        withAvatar ? (
          <ChatAvatar
            url={props.avatarUrl}
            fallbackUrl={props.avatarFallbackUrl}
            className="size-bubble-avatar shrink-0"
            hue="linear-gradient(135deg,#9db9e8,#4a72c9)"
            initial={props.avatarInitial}
          />
        ) : (
          <span className="size-bubble-avatar shrink-0" aria-hidden />
        )
      )}
    </div>
  )
}
