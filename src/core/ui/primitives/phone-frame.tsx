import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/**
 * 手机外框：深蓝描边 + 圆角（内部自行排版）。
 *
 * 曾经顶部有一条仿 iOS 状态栏（21:41 / 刘海 / 信号电量），已按需求移除：
 * 那三样都是纯装饰、不承载任何真实信息，而手机内已经有游戏自己的
 * 「通讯」标题栏与聊天头，多一条假状态栏反而抢层级。
 */
export function PhoneFrame(props: {
  children: ReactNode
  className?: string
  /**
   * 机身宽度档位：
   * - `list`（默认）会话列表，375px
   * - `chat` 聊天区，430px（聊天内容更多，需要更宽）
   */
  width?: 'list' | 'chat'
}) {
  const w = props.width === 'chat' ? 'w-[430px]' : 'w-[375px]'
  return (
    <div
      className={cn(
        'rounded-phone border-8 border-ss-deep bg-ss-tint shadow-pop',
        w,
        'max-w-full overflow-hidden',
        props.className,
      )}
    >
      {props.children}
    </div>
  )
}
