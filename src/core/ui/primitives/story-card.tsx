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

/** 章号白条上方的发光滤镜（选中态沿素材透明轮廓发光） */
const POSTER_GLOW =
  '[filter:drop-shadow(0_0_1px_var(--color-ss-cyan))_drop-shadow(0_0_3px_var(--color-ss-cyan))_drop-shadow(0_0_6px_var(--color-ss-cyan))]'

/**
 * 章节海报视觉（纯展示，非交互）：图片铺满容器 + 右上编号星饰 +
 * 图片下部悬浮「章号白条 / 章名深蓝条（✦ 青色前缀）/ 副题白条」；无图时为渐变占位。
 *
 * 从 `StoryCard` 抽出来的原因：横向「海报 + 列表」卡（`PosterListCard`）要在固定高度的
 * 左栏里放同一套海报视觉，但那不是选章控件——所以把像素级复刻的分栏条放进这个
 * 填满父容器的 div，交互语义（button / hover 缩放 / 锁定罩）留在调用方。
 *
 * 文字叠层比例按游戏 prefab（ui_mainlineex/StoryChapterPanel，卡 414×600）实测：
 * 章号白条左内缩 4.6%、高 6.9%；章名深蓝条左缘出界 3.4%、宽 102%（素材右端渐隐，
 * 用水平渐变复刻）；副题白条左 17.6%、宽 79.4%、高 6%。字号按 600 卡高换算（12/17/10px）。
 */
export function StoryPoster(props: {
  /** 右上大号编号（✦ 前缀星饰自带） */
  no?: string
  /** 章号白条文案；空串 / 缺省不渲染该条 */
  chapter?: string
  /** 章名深蓝条文案（必出） */
  title: string
  /** 副题白条文案；空串 / 缺省不渲染该条 */
  subtitle?: string
  /** 素材 URL；null / undefined 走渐变占位 */
  imageUrl?: string | null
  /** 图片填充方式：contain 保留素材透明边（选章海报），cover 裁切铺满（横图素材进竖栏） */
  fit?: 'contain' | 'cover'
  /** 选中发光（沿素材透明轮廓）；静态海报不传 */
  glow?: boolean
  className?: string
}) {
  const glow = props.glow === true ? POSTER_GLOW : ''
  const fit = props.fit ?? 'contain'
  return (
    <div className={cn('relative size-full overflow-hidden', props.className)}>
      {props.imageUrl !== undefined && props.imageUrl !== null ? (
        <img
          src={props.imageUrl}
          alt=""
          loading="lazy"
          draggable={false}
          className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain', glow)}
        />
      ) : (
        <div className={cn('size-full bg-gradient-to-b from-ss-deep-2 to-ss-deep', glow)} />
      )}
      {props.no !== undefined && props.no !== '' && (
        <span className="absolute right-1.5 top-1 flex items-start gap-0.5 text-4xl font-black leading-none text-white drop-shadow">
          {props.no}
          <span className="text-xs" aria-hidden>
            ✦
          </span>
        </span>
      )}
      {props.chapter !== undefined && props.chapter !== '' && (
        <span className="absolute bottom-[25.5%] left-[4.6%] flex h-[6.9%] w-fit items-center rounded-sm bg-white px-3 text-[12px] font-bold text-ss-primary-ink">
          {props.chapter}
        </span>
      )}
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
    </div>
  )
}

/**
 * 章节海报卡（对齐游戏选章样式）：`StoryPoster` 视觉 + 可选交互（点击 / 选中发光 / 锁定罩）。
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
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'group relative block w-44 overflow-hidden text-left transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan',
        props.className,
      )}
    >
      {/* 图片原生比例 416:616；draggable={false}：图片默认可拖拽，会打断列表容器的按住拖动平移 */}
      <div className="aspect-[416/616] w-full">
        <StoryPoster
          no={props.no}
          chapter={props.chapter}
          title={props.title}
          subtitle={props.subtitle}
          imageUrl={props.imageUrl}
          glow={props.selected}
        />
      </div>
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
