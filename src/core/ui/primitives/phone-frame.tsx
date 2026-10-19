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
   * 机身宽度档位（实机机身 437px，按 `--ss-fit` 缩放到 vw，见 src/index.css）：
   * - `list`（默认）会话列表，实机 375px
   * - `chat` 聊天区，实机 437px（聊天内容更多，需要更宽）
   *
   * 机身同时是**容器查询容器**（`@container`）：内部元素一律用 cqw 单位，
   * 机身变宽/变窄时等比缩放，比例永远与实机一致。
   */
  width?: 'list' | 'chat'
}) {
  const w = props.width === 'chat' ? 'w-ss-phone-chat' : 'w-ss-phone-list'
  return (
    <div
      className={cn(
        '@container rounded-phone border-phone-pad border-ss-deep bg-ss-tint shadow-pop',
        w,
        'max-w-full overflow-hidden',
        props.className,
      )}
    >
      {props.children}
    </div>
  )
}
