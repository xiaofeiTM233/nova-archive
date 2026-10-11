import { cn } from '@/lib/cn'

/** 青色渐变分节标题条（如「消耗材料」「主旋律技能」）。 */
export function SectionBar(props: { text: string; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-r-pill bg-gradient-to-r from-ss-cyan to-ss-cyan-deep px-4 py-1.5 text-sm font-bold text-white shadow-game [transform:skewX(-10deg)]',
        props.className,
      )}
    >
      <span className="block [transform:skewX(10deg)]">{props.text}</span>
    </div>
  )
}

/** 小信息胶囊（如「可合成次数 1029」「持有」）。 */
export function Chip(props: { label: string; value?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill bg-ss-primary-deep px-2.5 py-0.5 text-xs font-medium text-white',
        props.className,
      )}
    >
      {props.label}
      {props.value !== undefined && <span className="font-bold">{props.value}</span>}
    </span>
  )
}

export type StoryCardTone = 'default' | 'locked'

/** 章节海报卡（对应游戏章节选单）：大编号 + 章名旗标 + 标题条。 */
export function StoryCard(props: {
  no: string
  chapter: string
  title: string
  subtitle?: string
  locked?: boolean
  className?: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'group relative block w-44 overflow-hidden rounded-card bg-ss-deep text-left shadow-game transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan',
        props.className,
      )}
    >
      <div className="aspect-3/4 w-full bg-gradient-to-b from-ss-deep-2 to-ss-deep">
        <span className="absolute right-2 top-1 text-3xl font-black text-white/90 drop-shadow">
          {props.no}
        </span>
      </div>
      <span className="absolute left-2 top-2 rounded-pill bg-white px-2 py-0.5 text-xs font-bold text-ss-primary-ink shadow-game">
        {props.chapter}
      </span>
      <span className="absolute inset-x-1.5 bottom-1.5 space-y-1">
        <span className="flex items-center gap-1 text-sm font-bold text-white drop-shadow">
          <span className="text-ss-cyan">✦</span>
          {props.title}
        </span>
        {props.subtitle !== undefined && props.subtitle !== '' && (
          <span className="block truncate rounded-pill bg-ss-deep/70 px-2 py-0.5 text-xs text-white/90">
            {props.subtitle}
          </span>
        )}
      </span>
      {props.locked === true && (
        <span className="absolute inset-0 grid place-items-center bg-ss-deep/60 text-white">
          <svg viewBox="0 0 24 24" className="size-7" aria-hidden>
            <path
              d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Zm2 0h6V8a3 3 0 0 0-6 0Z"
              fill="currentColor"
            />
          </svg>
        </span>
      )}
    </button>
  )
}
