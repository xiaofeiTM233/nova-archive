import { useState } from 'react'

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

/**
 * 章节海报卡（对齐游戏选章渲染）：默认=chapter_stage 插画
 * + 右上编号白字 + Star_01 星饰（白化发光、闪烁循环）
 * + 下部「深蓝章名胶囊（白字）/ ✦标题白条 / 副题白条」左对齐按内容宽叠放；
 * 点击时辉光闪现（对应游戏 setout：辉光底外扩一圈 + 霓虹线框闪光后淡出）；
 * 锁定态对齐游戏 goLock 结构：50% 暗层 + Lock 开口锁素材（青色光晕）。
 * 两种规格（游戏原生）：rect=普通章（Light_01/Line_01 矩形 416:616），
 * arch=特别篇（Light_02/Line_02 拱顶 390:667，配 chapter_stage_SP1）。
 */
export function StoryCard(props: {
  no: string
  chapter: string
  title: string
  subtitle?: string
  imageUrl?: string | null
  /** 卡片规格：rect=普通章（默认），arch=特别篇拱形 */
  variant?: 'rect' | 'arch'
  locked?: boolean
  className?: string
  onClick?: () => void
}) {
  const arch = props.variant === 'arch'
  // 点击闪光（游戏 setout：imgline/imglight 亮起后淡出）
  const [flash, setFlash] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        setFlash(true)
        window.setTimeout(() => setFlash(false), 600)
        props.onClick?.()
      }}
      className={cn(
        'group relative block w-44 text-left shadow-game transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan',
        props.className,
      )}
    >
      {/* 卡面插画：rect 原生比例 416:616 / arch 拱形 390:667；渐变仅作无图 fallback */}
      <div
        className="relative w-full overflow-hidden"
        style={{ aspectRatio: arch ? '390 / 667' : '416 / 616' }}
      >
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
      </div>
      {/* 点击闪光（游戏 setout）：辉光底（imglight_1/2，外扩一圈）+ 霓虹线框（imgline/2）亮起后淡出 */}
      {flash && (
        <>
          <img
            src={enneadAssetUrl(arch ? 'StoryChapter_Light_02' : 'StoryChapter_Light_01')}
            alt=""
            aria-hidden
            className="pointer-events-none absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] animate-flash-out object-cover"
          />
          <img
            src={enneadAssetUrl(arch ? 'StoryChapter_Line_02' : 'StoryChapter_Line_01')}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full animate-flash-out object-cover"
          />
        </>
      )}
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
          <span className="max-w-full truncate bg-white/85 px-2 py-0.5 text-xs text-ss-ink-soft">
            {props.subtitle}
          </span>
        )}
      </span>
      {/* 锁定态（游戏 goLock：暗层 0.5 + imgLock 开口锁 + 光晕） */}
      {props.locked === true && (
        <span className="absolute inset-0 grid place-items-center bg-ss-deep/50">
          <img
            src={enneadAssetUrl('StoryChapter_Lock')}
            alt=""
            className="w-9 [filter:drop-shadow(0_0_8px_rgb(39_207_226/0.9))]"
          />
        </span>
      )}
    </button>
  )
}
