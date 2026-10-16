import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** 手机外框：深蓝描边 + 圆角 + 刘海（内部自行排版）。footer 用于底部 Tab 栏槽位。 */
export function PhoneFrame(props: { children: ReactNode; footer?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-phone border-8 border-ss-deep bg-ss-tint shadow-pop',
        'w-[375px] max-w-full overflow-hidden',
        props.className,
      )}
    >
      <div className="flex shrink-0 items-center justify-between bg-ss-tint-deep px-5 pb-1 pt-2 text-xs font-medium text-ss-ink-strong">
        <span>21:41</span>
        <span className="h-4 w-20 rounded-pill bg-ss-deep/90" aria-hidden />
        <span className="flex items-center gap-1" aria-hidden>
          <span className="h-2 w-4 rounded-sm bg-ss-ink-strong" />
          <span className="h-2.5 w-5 rounded-sm bg-ss-ink-strong" />
        </span>
      </div>
      {props.children}
      {props.footer !== undefined && <div className="shrink-0">{props.footer}</div>}
    </div>
  )
}
