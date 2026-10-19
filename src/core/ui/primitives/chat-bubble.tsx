import { useState } from 'react'

import { cn } from '@/lib/cn'

/**
 * 圆形头像：有素材 URL 时显示真实头像图，加载失败或无素材回退占位。
 * 对应游戏心链对话的头像位（联系人 / 发送者 / 玩家）。
 *
 * `initial` 用于无图时显示首字（主角没有立绘，用首字占位比纯色块更可读，
 * 见 `useAssets.ts` 的 NO_PORTRAIT_SPEAKERS）。
 *
 * `fallbackUrl`：主图 404 时的第二候选。头像素材有两个尺寸档
 * （`head_{id}01_S` 圆形小图 / `head_{id}01_XL` 矩形大图），绝大多数角色两档都有，
 * 但实测存在只缺一档的 id（如 112 只有 XL、131/138 只有 S），所以调用方传
 * 「S 优先、XL 兜底」两个地址，避免个别角色直接掉成渐变色块。
 * 两档都失败才显示占位。
 */
export function ChatAvatar(props: {
  url?: string | null
  /** url 失败后的备选图（如 S 缺失回退 XL） */
  fallbackUrl?: string | null
  hue?: string
  /** 无图时的首字（如主角名字的首字） */
  initial?: string
  className?: string
}) {
  const candidates = [props.url ?? null, props.fallbackUrl ?? null].filter(
    (u): u is string => u !== null && u !== '',
  )
  // 失败到第几张：只在同一组候选内递增；候选组换了（换联系人/换发言者）
  // 就在渲染期把游标重置回 0，不必 useEffect。
  const [failedIndex, setFailedIndex] = useState(0)
  const [seenKey, setSeenKey] = useState(candidates.join('|'))
  const key = candidates.join('|')
  if (key !== seenKey) {
    setSeenKey(key)
    setFailedIndex(0)
  }
  const src = candidates[failedIndex]
  if (src !== undefined) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailedIndex((i) => i + 1)}
        className={cn('rounded-pill border-2 border-white object-cover shadow-game', props.className)}
      />
    )
  }
  return (
    <span
      className={cn(
        'grid place-items-center rounded-pill border-2 border-white text-[13px] font-bold text-white shadow-game',
        props.className,
      )}
      style={{ background: props.hue ?? 'linear-gradient(135deg,#7fd8a8,#3f9e6b)' }}
      aria-hidden
    >
      {props.initial ?? ''}
    </span>
  )
}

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
