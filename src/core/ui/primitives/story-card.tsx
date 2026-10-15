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
 * 图片下部悬浮「章名深蓝斜切条 / ✦标题深蓝斜切条 / 副题白斜切条」（skewX 复刻
 * 游戏白模 db_chapter_title_1 形状）；无图时为渐变占位。
 */
export function StoryCard(props: {
  no: string
  chapter: string
  title: string
  subtitle?: string
  imageUrl?: string | null
  locked?: boolean
  selected?: boolean
  className?: string
  onClick?: () => void
}) {
  // 选中态：多层 drop-shadow 沿图片透明轮廓（素材自带白框）发光，而非 div 方框
  const selectedGlow = props.selected
    ? '[filter:drop-shadow(0_0_1px_var(--color-ss-cyan))_drop-shadow(0_0_3px_var(--color-ss-cyan))_drop-shadow(0_0_6px_var(--color-ss-cyan))]'
    : ''
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'group relative block w-44 overflow-hidden text-left transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan',
        props.className,
      )}
    >
      {/* 图片原生比例 416:616，无背景纯图片（contain 留空透明）；渐变仅作无图 fallback */}
      <div className="aspect-[416/616] w-full">
        {props.imageUrl !== undefined && props.imageUrl !== null ? (
          <img
            src={props.imageUrl}
            alt=""
            loading="lazy"
            className={cn('size-full object-contain', selectedGlow)}
          />
        ) : (
          <div className={cn('size-full bg-gradient-to-b from-ss-deep-2 to-ss-deep', selectedGlow)} />
        )}
        <span className="absolute right-1.5 top-1 flex items-start gap-0.5 text-4xl font-black leading-none text-white drop-shadow">
          {props.no}
          <span className="text-xs" aria-hidden>
            ✦
          </span>
        </span>
      </div>
      {/* 文字叠层：悬浮于图片下部（不贴底，副题下方仍露图片，对齐游戏选章）；
          三条均为游戏同款斜切条形状（db_chapter_title_1 白模为 / 向斜切圆角端块，
          此处按 SectionBar 惯例以 skewX(-10deg) 复刻形状）。配色对齐游戏 prefab
          （ui_mainlineex/StoryChapterPanel）：章号 = 白底深字条 db_chapter_title_1
          （文字 #263C78）、章名 = 深蓝底白字条 db_chapter_title_2 + 青色 ✦、
          副题 = 白底深字条 db_chapter_title_4 */}
      <span className="absolute inset-x-1.5 bottom-[12%] block">
        <span className="mb-1 block w-fit rounded-sm bg-white px-2.5 py-0.5 text-xs font-bold text-ss-primary-ink [transform:skewX(-10deg)]">
          <span className="block [transform:skewX(10deg)]">{props.chapter}</span>
        </span>
        <span className="block w-fit rounded-sm bg-ss-primary-deep px-2 py-1 text-sm font-bold text-white [transform:skewX(-10deg)]">
          <span className="block [transform:skewX(10deg)]">
            <span className="text-ss-cyan">✦ </span>
            {props.title}
          </span>
        </span>
        {props.subtitle !== undefined && props.subtitle !== '' && (
          <span className="mx-auto mt-0.5 block w-fit max-w-full truncate rounded-sm bg-white px-2 py-0.5 text-xs text-ss-ink-soft [transform:skewX(-10deg)]">
            <span className="block [transform:skewX(10deg)]">{props.subtitle}</span>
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
