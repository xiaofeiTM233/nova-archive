import { cn } from '@/lib/cn'

/**
 * 游戏内手机底部 Tab 栏：通讯 / 邀约 / 邮寄 三胶囊。
 * 纯视觉还原（当前项目只有「通讯」有对应功能页），不绑定切换行为。
 */
export function PhoneTabBar(props: { className?: string }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 border-t border-white/60 bg-ss-tint-deep px-3 py-2',
        props.className,
      )}
      aria-hidden
    >
      <span className="relative flex flex-1 items-center justify-center gap-1.5 rounded-pill bg-ss-deep px-2 py-2 text-xs font-bold text-white shadow-game">
        <BubbleIcon className="size-4 shrink-0" />
        通讯
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-pill bg-ss-danger ring-2 ring-ss-tint-deep" />
      </span>
      <span className="flex flex-1 items-center justify-center gap-1.5 rounded-pill bg-white px-2 py-2 text-xs font-bold text-ss-ink-strong shadow-game">
        <CalendarIcon className="size-4 shrink-0" />
        邀约
      </span>
      <span className="flex flex-1 items-center justify-center gap-1.5 rounded-pill bg-white px-2 py-2 text-xs font-bold text-ss-ink-strong shadow-game">
        <TruckIcon className="size-4 shrink-0" />
        邮寄
      </span>
    </div>
  )
}

/** 通讯：气泡 */
function BubbleIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={props.className}>
      <path
        d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 邀约：日历 */
function CalendarIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={props.className}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

/** 邮寄：厢式货车 */
function TruckIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={props.className}>
      <path
        d="M2.5 7.5A1.5 1.5 0 0 1 4 6h9v10H4a1.5 1.5 0 0 1-1.5-1.5v-7ZM13 9h3.6a2 2 0 0 1 1.8 1.1l2 3.4a2 2 0 0 1 .3 1v1.5a1.5 1.5 0 0 1-1.5 1.5H13V9Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="18" r="2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17" cy="18" r="2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}
