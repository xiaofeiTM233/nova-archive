import { cn } from '@/lib/cn'

/**
 * 定位针图标（游戏内「📍」标记的形状）。
 *
 * 之前这个 path 在 `PageBanner`（页首旗标）和 `RecordDialog`（记录面板标题）里
 * 各写了一份，心链页的地标行却用的是 emoji 📍——同一个语义三处样式不一致。
 * 现在收成一个原语，统一取色 `currentColor`、统一 path。
 */
export function PinIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-4 shrink-0', props.className)} aria-hidden>
      <path
        d="M12 2a7 7 0 0 1 7 7c0 4.9-4.6 9.6-6.4 11.2a1 1 0 0 1-1.3 0C9.6 18.6 5 13.9 5 9a7 7 0 0 1 7-7Zm0 4.6A2.4 2.4 0 1 0 12 11.4 2.4 2.4 0 0 0 12 6.6Z"
        fill="currentColor"
      />
    </svg>
  )
}
