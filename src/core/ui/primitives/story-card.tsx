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
 * 章节海报卡（对齐游戏选章渲染，复用 StoryChapter 素材）：
 * Light_01 青色辉光底（外扩一圈露出光边）→ chapter_stage 插画 → Line_01 霓虹线框叠加
 * → 右上编号 + Star_01 星饰（白化发光、闪烁循环）→ hover 光扫
 * → 下部「深蓝章名胶囊 / ✦标题白条 / Txt_01 副题条底图」左对齐叠放；
 * 锁定态对齐游戏 goLock 结构：50% 暗层 + Lock 开口锁素材（青色光晕）+ 锁定文字。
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
        'group relative block w-44 text-left shadow-game transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan',
        props.className,
      )}
    >
      {/* 辉光底（游戏 imglight_1）：外扩一圈，四周露出淡青光边 */}
      <img
        src={enneadAssetUrl('StoryChapter_Light_01')}
        alt=""
        loading="lazy"
        aria-hidden
        className="absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] object-cover opacity-50"
      />
      {/* 卡面插画：原生比例 416:616；渐变仅作无图 fallback */}
      <div className="relative aspect-[416/616] w-full overflow-hidden">
        {props.imageUrl !== undefined && props.imageUrl !== null ? (
          <img src={props.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="size-full bg-gradient-to-b from-ss-deep-2 to-ss-deep" />
        )}
        <span className="absolute right-1.5 top-1 flex items-end gap-1 text-4xl font-black leading-none text-white drop-shadow">
          {props.no}
          {/* 星饰（游戏 fx/star → Star_01 素材）：白化 + 发光 + 闪烁循环 */}
          <img
            src={enneadAssetUrl('StoryChapter_Star_01')}
            alt=""
            aria-hidden
            className="mb-1.5 w-2.5 animate-star-twinkle [filter:brightness(0)_invert(1)_drop-shadow(0_0_3px_rgb(255_255_255/0.9))]"
          />
        </span>
        {/* hover 光扫 */}
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent opacity-0 group-hover:animate-sheen"
          aria-hidden
        />
      </div>
      {/* 霓虹线框（游戏 imgline）：叠加卡面 */}
      <img
        src={enneadAssetUrl('StoryChapter_Line_01')}
        alt=""
        loading="lazy"
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full object-cover"
      />
      {/* 文字叠层：压在图片下部、左对齐按内容宽；胶囊与标题条之间留空隙，标题条与副题条无缝 */}
      <span className="absolute inset-x-2 bottom-1.5 flex flex-col items-start">
        <span className="mb-1.5 rounded-pill bg-ss-primary-deep px-2.5 py-0.5 text-xs font-bold text-white">
          {props.chapter}
        </span>
        <span className="bg-white px-2 py-1 text-sm font-bold text-ss-primary-ink">
          <span className="text-ss-cyan">✦ </span>
          {props.title}
        </span>
        {props.subtitle !== undefined && props.subtitle !== '' && (
          /* 副题条：Txt_01 白条底图（右端自带 ••• 渐隐装饰）+ 文字叠加 */
          <span className="relative flex h-5 max-w-full items-center overflow-hidden">
            <img
              src={enneadAssetUrl('StoryChapter_Txt_01')}
              alt=""
              loading="lazy"
              aria-hidden
              className="absolute inset-0 size-full object-cover"
            />
            <span className="relative truncate px-1.5 text-xs font-medium text-ss-ink">{props.subtitle}</span>
          </span>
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
