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
