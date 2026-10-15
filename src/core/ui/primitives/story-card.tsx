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

/**
 * 章节海报卡（对齐游戏选章样式）：图片铺满卡面（自带白框即描边）+ 右上编号星饰 +
 * 图片下部「章名胶囊 / ✦标题白条 / 副题白条」三层贴边叠放；无图时为渐变占位。
 */
export function StoryCard(props: {
  no: string
  chapter: string
  title: string
  subtitle?: string
  imageUrl?: string | null
  locked?: boolean
  className?: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'group relative block w-44 overflow-hidden text-left shadow-game transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan',
        props.className,
      )}
    >
      {/* 图片原生比例 416:616，无背景纯图片（contain 留空透明）；渐变仅作无图 fallback */}
      <div className="aspect-[416/616] w-full">
        {props.imageUrl !== undefined && props.imageUrl !== null ? (
          <img src={props.imageUrl} alt="" loading="lazy" className="size-full object-contain" />
        ) : (
          <div className="size-full bg-gradient-to-b from-ss-deep-2 to-ss-deep" />
        )}
        <span className="absolute right-1.5 top-1 flex items-end gap-1 text-4xl font-black leading-none text-white [text-shadow:0_2px_6px_rgb(29_58_128/0.65),0_1px_1px_rgb(29_58_128/0.55)]">
          {props.no}
          <span className="mb-1 text-xs [text-shadow:0_1px_3px_rgb(29_58_128/0.65)]" aria-hidden>
            ✦
          </span>
        </span>
      </div>
      {/* 文字叠层：压在图片下部、整体左右内缩（不贴卡缘，白条位于白框内侧，对齐游戏选章）；
          胶囊与标题条之间留空隙，标题条与副题条无缝 */}
      <span className="absolute inset-x-1.5 bottom-0 block">
        <span className="mb-1.5 block w-fit rounded-pill bg-white px-2.5 py-0.5 text-xs font-bold text-ss-primary-ink">
          {props.chapter}
        </span>
        <span className="block bg-white px-2 py-1 text-sm font-bold text-ss-primary-ink">
          <span className="text-ss-cyan">✦ </span>
          {props.title}
        </span>
        {props.subtitle !== undefined && props.subtitle !== '' && (
          <span className="block truncate bg-white/85 px-2 py-0.5 text-xs text-ss-ink-soft">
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
