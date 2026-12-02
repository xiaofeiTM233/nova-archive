import { useState } from 'react'

import { cn } from '@/lib/cn'

/** 表情贴纸：素材缺失或网络失败时退回文字占位，避免破图图标。 */
export function StickerImage(props: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <span className={cn('text-sm text-ss-ink-faint', props.className)}>［表情］</span>
  }
  return (
    <img
      src={props.src}
      alt="表情"
      draggable={false}
      onError={() => setFailed(true)}
      className={props.className}
    />
  )
}
