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
 * 图片下部悬浮「章号白条 / 章名深蓝条（✦ 青色前缀）/ 副题白条」；无图时为渐变占位。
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
      {/* 图片原生比例 416:616，无背景纯图片（contain 留空透明）；渐变仅作无图 fallback。
          draggable={false}：图片默认可拖拽，会触发浏览器原生拖拽、打断列表容器的按住拖动平移 */}
      <div className="aspect-[416/616] w-full">
        {props.imageUrl !== undefined && props.imageUrl !== null ? (
          <img
            src={props.imageUrl}
            alt=""
            loading="lazy"
            draggable={false}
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
      {/* 文字叠层：三条按游戏 prefab（ui_mainlineex/StoryChapterPanel，卡 414×600）实测比例复刻。
          章号 = db_chapter_title_1 白条：左内缩 19/414≈4.6%、高 41/600≈6.9%、白底、字 #263C78；
          章名 = db_chapter_title_2 深蓝条：左缘出界 14/414≈3.4%、总宽 424/414≈102%，但素材右端
                alpha 由 255 线性渐隐到 0（实测 x=0~31% 实心）→ 用水平渐变复刻右侧淡出；
          副题 = db_chapter_title_3 白条：左 73/414≈17.6%、宽 329/414≈79.4%、高 36/600≈6%。
          字号按卡高换算（素材原字号 28/40/24 @ 600 卡高 → 12/17/10px）。*/}
      <span className="absolute bottom-[25.5%] left-[4.6%] flex h-[6.9%] w-fit items-center rounded-sm bg-white px-3 text-[12px] font-bold text-ss-primary-ink">
        {props.chapter}
      </span>
      <span className="absolute -left-[3.4%] bottom-[13.5%] flex h-[11.3%] w-[102.4%] items-center rounded-sm bg-[linear-gradient(90deg,var(--color-ss-primary-deep)_28%,transparent_99%)] pl-2 text-[17px] font-bold text-white">
        <span className="text-[12px] text-ss-cyan" aria-hidden>
          ✦
        </span>
        <span className="ml-1 truncate">{props.title}</span>
      </span>
      {props.subtitle !== undefined && props.subtitle !== '' && (
        <span className="absolute bottom-[9.1%] left-[17.6%] flex h-[6%] w-fit max-w-[79.4%] items-center rounded-sm bg-white pl-2 pr-2 text-[10px] font-bold text-ss-ink-soft">
          <span className="truncate">{props.subtitle}</span>
        </span>
      )}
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
