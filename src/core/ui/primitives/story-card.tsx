import { cn } from '@/lib/cn'
import { enneadAssetUrl } from '@/core/assets/cdn'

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
 * 章节海报卡（对齐游戏选章渲染）：图片铺满卡面（自带白框即描边）+ 右上编号星饰（闪烁循环）
 * + hover 光扫 + 图片下部「章名胶囊（深蓝底白字）/ ✦标题白条 / 副题白条」左对齐叠放；
 * 锁定态对齐游戏 goLock 结构：50% 暗层 + 开口锁图标（StoryChapter_Lock 素材，青色光晕）+ 锁定文字。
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
        <span className="absolute right-1.5 top-1 flex items-end gap-1 text-4xl font-black leading-none text-white drop-shadow">
          {props.no}
          {/* 星饰闪烁循环（对应游戏 fx/star） */}
          <span className="mb-1 animate-star-twinkle text-xs" aria-hidden>
            ✦
          </span>
        </span>
      </div>
      {/* hover 光扫（对应游戏 imgline/imglight 高光线） */}
      <span
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent opacity-0 group-hover:animate-sheen"
        aria-hidden
      />
      {/* 文字叠层：压在图片下部、左对齐按内容宽（标题条/副题条 w-fit，对齐游戏选章）；
          胶囊与标题条之间留空隙，标题条与副题条无缝 */}
      <span className="absolute inset-x-1.5 bottom-0 flex flex-col items-start">
        <span className="mb-1.5 rounded-pill bg-ss-primary-deep px-2.5 py-0.5 text-xs font-bold text-white">
          {props.chapter}
        </span>
        <span className="bg-white px-2 py-1 text-sm font-bold text-ss-primary-ink">
          <span className="text-ss-cyan">✦ </span>
          {props.title}
        </span>
        {props.subtitle !== undefined && props.subtitle !== '' && (
          <span className="max-w-full truncate bg-white/85 px-2 py-0.5 text-xs text-ss-ink-soft">{props.subtitle}</span>
        )}
      </span>
      {/* 锁定态（游戏 goLock：暗层 0.5 + imgLock 开口锁 + 光晕 + txtLock 文字） */}
      {props.locked === true && (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-ss-deep/50">
          <img
            src={enneadAssetUrl('StoryChapter_Lock')}
            alt=""
            className="w-9 [filter:drop-shadow(0_0_8px_rgb(39_207_226/0.9))]"
          />
          <span className="text-xs font-medium text-white/90">未解锁</span>
        </span>
      )}
    </button>
  )
}
