import { cn } from '@/lib/cn'

/** 拓扑图时间胶囊（灰色半透明）。 */
export function TimePill(props: { text: string }) {
  return (
    <span className="inline-block rounded-pill bg-ss-deep/45 px-3 py-1 text-xs text-white/95">
      {props.text}
    </span>
  )
}

export type TopoVariant = 'story' | 'battle' | 'final'

/** 拓扑节点卡：白卡=剧情，青卡=战斗，金框黑卡=终局。 */
export function TopoNode(props: { code: string; title: string; variant?: TopoVariant }) {
  const v = props.variant ?? 'story'
  if (v === 'final') {
    return (
      <div className="rounded-game border-2 border-ss-gold bg-gradient-to-b from-ss-deep to-black p-[2px] shadow-pop">
        <div className="flex items-center gap-2.5 rounded-card bg-ink-strong px-3 py-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-pill bg-ss-gold/20 text-ss-gold">
            ★
          </span>
          <span>
            <span className="block text-sm font-bold text-ss-gold">{props.code}</span>
            <span className="block text-xs text-white/70">{props.title}</span>
          </span>
        </div>
      </div>
    )
  }
  return (
    <div
      className={cn(
        'relative flex items-center gap-2 rounded-r-game rounded-l-card px-3 py-2.5 shadow-game',
        v === 'battle'
          ? 'bg-gradient-to-r from-ss-cyan to-ss-cyan-deep text-white'
          : 'bg-white text-ss-primary',
      )}
    >
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-sm font-bold">
          {props.code}
          {v === 'story' && (
            <svg viewBox="0 0 24 24" className="size-3.5 opacity-70" aria-hidden>
              <path d="M6 2h9l4 4v16H6Z" fill="currentColor" />
            </svg>
          )}
          {v === 'battle' && <span className="text-xs">✕</span>}
        </span>
        <span
          className={cn(
            'block truncate text-xs',
            v === 'battle' ? 'text-white/90' : 'text-ss-primary-ink/80',
          )}
        >
          {props.title}
        </span>
      </span>
    </div>
  )
}
