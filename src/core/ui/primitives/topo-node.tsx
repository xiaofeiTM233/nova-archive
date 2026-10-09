import { cn } from '@/lib/cn'

/** 拓扑图时间胶囊（灰色半透明）。 */
export function TimePill(props: { text: string }) {
  return (
    <span className="inline-block rounded-pill bg-ss-deep/45 px-3 py-1 text-xs text-white/95">
      {props.text}
    </span>
  )
}

export type TopoVariant = 'story' | 'battle'

// __TOPO2__
/** 右侧双层雪佛龙（行进方向暗示），填充式、贴右缘。 */
function Chevrons(props: { className?: string }) {
  return (
    <svg viewBox="0 0 34 56" preserveAspectRatio="xMaxYMid slice" className={props.className} aria-hidden>
      <path d="M2 2 L20 28 L2 54" fill="none" stroke="currentColor" strokeWidth="9" />
      <path d="M16 2 L34 28 L16 54" fill="none" stroke="currentColor" strokeWidth="9" />
    </svg>
  )
}

function DocIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={props.className} aria-hidden>
      <path d="M5 2h9l6 6v14H5Z" fill="currentColor" opacity="0.95" />
      <path d="M14 2v6h6Z" fill="#ffffff" opacity="0.35" />
      <path d="M8 12h9M8 15.5h9M8 19h6" stroke="#ffffff" strokeWidth="1.6" />
    </svg>
  )
}

function SwordsIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={props.className} aria-hidden>
      <path
        d="M4 3l7.2 7.2-1.8 1.8L4 6.6V3Zm16 0v3.6l-9.8 9.8 2.2 2.2-1.6 1.6-2.6-2.6-2.6 2.6L4 18.6l2.6-2.6L4 13.4 5.6 11.8l2.2 2.2Z"
        fill="currentColor"
      />
    </svg>
  )
}

// __TOPO3__
/** 拓扑节点卡：白卡=剧情（蓝图标），青渐变卡=战斗（白剑）。右侧双层雪佛龙。 */
export function TopoNode(props: { code: string; title: string; variant?: TopoVariant }) {
  const battle = props.variant === 'battle'
  return (
    <div
      className={cn(
        'relative flex w-40 shrink-0 flex-col justify-center overflow-hidden rounded-lg py-2.5 pl-3.5 pr-10 shadow-game',
        battle
          ? 'bg-gradient-to-r from-ss-cyan to-ss-cyan-deep text-white'
          : 'bg-white text-ss-primary-ink',
      )}
    >
      <Chevrons
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 h-full w-9',
          battle ? 'text-white/35' : 'text-ss-tint-deep',
        )}
      />
      <div className="relative flex items-center gap-1.5">
        <span className="text-xl font-black leading-none tracking-wide">{props.code}</span>
        {battle ? (
          <SwordsIcon className="size-4.5 text-white" />
        ) : (
          <DocIcon className="size-4.5 text-ss-primary" />
        )}
      </div>
      <div
        className={cn(
          'relative mt-1 truncate text-xs font-semibold',
          battle ? 'text-white/95' : 'text-ss-primary-ink/90',
        )}
      >
        {props.title}
      </div>
    </div>
  )
}

/** 节点连接线：细亮线 + 两端圆珠。 */
export function TopoLink(props: { className?: string }) {
  return (
    <div className={cn('flex shrink-0 items-center self-center', props.className ?? 'w-12')}>
      <span className="size-2 rounded-pill bg-white/80 shadow-game" aria-hidden />
      <span className="h-0.5 flex-1 bg-white/70" aria-hidden />
      <span className="size-2 rounded-pill bg-white/80 shadow-game" aria-hidden />
    </div>
  )
}
