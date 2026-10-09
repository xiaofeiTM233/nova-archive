import { cn } from '@/lib/cn'

/**
 * 场景时间地点卡（SetSceneHeading 演出，对应游戏全屏过场）：
 * 左下深蓝平行四边形面板 = 青色时间片 + 月份 + 大字日期 + 定位地点。
 */
export function SceneHeadingCard(props: {
  time: string
  month: string
  day: string
  place: string
  subPlace?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 z-20 flex items-end bg-black/10',
        props.className,
      )}
    >
      <div className="m-0 bg-ss-deep/95 pb-8 pl-10 pr-14 pt-6 text-white shadow-pop [transform:skewX(-10deg)] [transform-origin:bottom_left] -ml-6">
        <div className="[transform:skewX(10deg)]">
          <div className="flex items-baseline gap-2">
            <span className="rounded-pill bg-ss-cyan px-3 py-0.5 text-lg font-bold tracking-wide">
              {props.time}
            </span>
            <span className="text-xl font-semibold">{props.month}</span>
          </div>
          <div className="mt-1 text-5xl font-bold leading-tight tracking-wider drop-shadow">
            {props.day}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-sm">
            <svg viewBox="0 0 24 24" className="size-4 text-ss-cyan" aria-hidden>
              <path
                d="M12 2a7 7 0 0 1 7 7c0 4.9-4.6 9.6-6.4 11.2a1 1 0 0 1-1.3 0C9.6 18.6 5 13.9 5 9a7 7 0 0 1 7-7Zm0 4.6A2.4 2.4 0 1 0 12 11.4 2.4 2.4 0 0 0 12 6.6Z"
                fill="currentColor"
              />
            </svg>
            <span className="font-medium text-white">{props.place}</span>
            {props.subPlace !== undefined && props.subPlace !== '' && (
              <span className="font-medium text-ss-cyan">{props.subPlace}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
