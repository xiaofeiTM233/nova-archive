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
/** 拓扑节点卡：白卡=剧情（蓝图标），青渐变卡=战斗（白剑）；右侧双箭头纹（游戏标牌样式）。 */
export function TopoNode(props: { code: string; title: string; variant?: TopoVariant }) {
  const battle = props.variant === 'battle'
  return (
    <div
      className={cn(
        'relative flex w-40 shrink-0 flex-col justify-center overflow-hidden rounded-lg py-2.5 pl-3.5 pr-3.5 shadow-game',
        battle
          ? 'bg-gradient-to-r from-ss-cyan to-ss-cyan-deep text-white'
          : 'bg-white text-ss-primary-ink',
      )}
    >
      {/* 右侧双箭头纹装饰（游戏标牌的 » 纹） */}
      <svg
        viewBox="0 0 24 40"
        className="pointer-events-none absolute -right-0.5 top-1/2 h-[calc(100%-8px)] w-6 -translate-y-1/2"
        aria-hidden
      >
        <path
          d="M4 4l10 16L4 36M14 4l10 16-10 16"
          fill="none"
          stroke={battle ? 'rgba(255,255,255,0.35)' : 'rgba(93,134,214,0.28)'}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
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
