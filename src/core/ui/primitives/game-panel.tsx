import type { HTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

/** 游戏语义面板：锐利小圆角 + 金色细描边 + 深底（占位样式）。 */
export function GamePanel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-game border border-ss-card-border bg-ss-card/85 shadow-game',
        'animate-fade-in',
        className,
      )}
      {...props}
    />
  )
}
