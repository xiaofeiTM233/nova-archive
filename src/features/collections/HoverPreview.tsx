import { useState } from 'react'
import { createPortal } from 'react-dom'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { cn } from '@/lib/cn'

/**
 * 卡片行的 hover 浮层（篇目详情卡）。
 *
 * 造型**照抄主线线路图的 `NodeTooltip`**（`src/features/topo/LineCanvas.tsx`）：
 * 深蓝半透明卡 `bg-ss-deep/95` + 白 20% 描边环 + `backdrop-blur-sm`，
 * 顶部 16:9 横幅、下面编号（青）/ 关卡名、时间胶囊、简介。
 * 之前这里是一张白色实心卡贴在行右侧，跟全站浮层不是一家，用户明确要求参考线路图。
 *
 * 四条约束决定了实现形态：
 *
 * 1. **不改变布局**：浮层 `fixed` 定位 + `getBoundingClientRect` 摆位。
 *    卡片墙是分列布局，往文档流里插 `absolute` 会被列宽参与计算、把瀑布流挤变形。
 * 2. **不穿透容器**：卡片壳有 `overflow-hidden`，`Portal` 到 `document.body` 才不会被裁。
 * 3. **不抢点击**：`pointer-events-none`，浮层盖住邻行时仍然点得到下面那一行。
 * 4. **不放不下也不顶出屏幕**：横向把中心夹在 `[EDGE, innerWidth - EDGE]` 之间，
 *    纵向按触发点离视口顶部的距离决定弹上还是弹下。
 */

/** 卡片宽度，与线路图浮层一致（`w-48`） */
const BOX_W = 192
/** 横向夹取边界：半个卡宽 + 一点余量，保证整卡不出视口 */
const EDGE_X = BOX_W / 2 + 8
/** 线路上方空间不足这个高度就改往下弹 */
const FLIP_MIN_TOP = 240
const GAP = 4

export function HoverPreview(props: {
  asset: string | null
  anchor: DOMRect | null
  /** 篇目编号（主线有，其余分类为空） */
  code?: string
  /** 篇目名（卡片墙的行名，已剥掉公共前缀） */
  label?: string
  /** 一句话简介 */
  desc?: string
  /** 时间胶囊文本 */
  time?: string
}) {
  const { asset, anchor, code, label, desc, time } = props
  if (anchor === null) return null

  const placeAbove = anchor.top > FLIP_MIN_TOP
  const left = Math.min(Math.max(anchor.left + anchor.width / 2, EDGE_X), window.innerWidth - EDGE_X)
  const style: React.CSSProperties = placeAbove
    ? { left, bottom: window.innerHeight - anchor.top + GAP }
    : { left, top: anchor.bottom + GAP }

  return createPortal(
    <div
      role="tooltip"
      className="pointer-events-none fixed z-50 w-48 -translate-x-1/2 rounded-card bg-ss-deep/95 px-2.5 py-2 text-white shadow-pop ring-1 ring-white/20 backdrop-blur-sm"
      style={style}
    >
      {/* key 换图即重建 <img>：加载态随之归零，不用 effect 去 setState */}
      {asset !== null && <PreviewImage key={asset} asset={asset} />}
      <div className="flex items-baseline gap-1">
        {code !== undefined && code !== '' && <span className="shrink-0 text-sm font-black text-ss-cyan">{code}</span>}
        <span className="min-w-0 flex-1 truncate text-xs font-bold">{label ?? ''}</span>
      </div>
      {time !== undefined && time !== '' && (
        <div className="mt-1">
          <span className="inline-block rounded-pill bg-ss-deep/45 px-3 py-1 text-xs text-white/95">{time}</span>
        </div>
      )}
      {desc !== undefined && desc !== '' && <p className="mt-1 text-[13px] leading-snug text-white/80">{desc}</p>}
    </div>,
    document.body,
  )
}

/**
 * 浮层里的预览图。固定 16:9 框 + `cover` 裁切，主线路图浮层就是这么做的：
 *
 * - 横幅素材（`banner_StorySet_*` / `banner_avg_chapter*`）本来就是 16:9 宽图，直接铺满；
 * - 竖版素材（`ep_character_*` 254×132 的横图、`outfit_*_d` 502×222）比例各异，
 *   统一进 16:9 框只会在上下留白，用 `object-cover` 裁掉一点点边缘比留白更像「游戏内截图」。
 *
 * 加载前保持透明、失败整块不渲染——hover 没有图好过一个破图框。
 */
function PreviewImage(props: { asset: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return null

  return (
    <div className="relative mb-1.5 aspect-video w-full overflow-hidden rounded-[5px]">
      <img
        src={enneadAssetUrl(props.asset)}
        alt=""
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-opacity duration-150',
          loaded ? 'opacity-100' : 'opacity-0',
        )}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </div>
  )
}
