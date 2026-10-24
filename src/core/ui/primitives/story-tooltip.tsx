import { useState } from 'react'
import { createPortal } from 'react-dom'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { TimePill } from './topo-node'

/**
 * 全站唯一的篇目/节点 hover 浮层。
 *
 * 原本只有主线线路图有一份（`LineCanvas.tsx` 的 `NodeTooltip`），档案库卡片墙又抄了一份，
 * 两份靠复制维持一致，很快就飘了：档案库那份预览图用 `object-cover` 铺满，把横幅素材四边
 * 自带的白描边整个留在框里（用户报的「漏出白色边框」），夹取边界和翻转阈值也和线路图不同。
 * 现在只留这一份实现，两个页面都渲染它。
 *
 * 摆位约束（以线路图那一份的数值为准）：
 * - `fixed` + `createPortal(document.body)`：不被祖先 `overflow-hidden` 裁掉；
 * - 横向把中心夹在 `[EDGE_X, innerWidth - EDGE_X]`，整卡不出视口；
 * - 纵向按触发点离视口顶部够不够 `FLIP_MIN_TOP` 决定弹上还是弹下；
 * - `pointer-events-none`：浮层盖住邻行时仍然点得到下面那一行。
 */

/** 卡片宽度（`w-48` = 12rem），与线路图浮层一致 */
const BOX_W = 192
/** 横向夹取边界：半个卡宽 + 余量（= 线路图的 140） */
const EDGE_X = BOX_W / 2 + 44
/** 上方空间不足这个高度就改往下弹（= 线路图的 280） */
const FLIP_MIN_TOP = 280
/** 浮层与触发元素的间距 */
const GAP = 4

/**
 * `banner_*` 素材（388×164）是带硬边框的「卡面」，边框逐像素实测（`banner_avg_chapter4`，
 * 其它横幅同构）：
 *
 * ```
 * y=0..2    深蓝描边   x=0..3    深蓝描边
 * y=3..4    白线 250   x=4..5    白线 250
 * y=5..150  插图区     x=6..381  插图区
 * y=151..152 白线      x=382..383 白线
 * y=153..155 深蓝描边  x=384..387 深蓝描边
 * y=156..163 投影留白
 * ```
 *
 * 边框下面还压着一层「圆角抗锯齿」：素材左右两列 alpha 是 0，再往里一两列 alpha 也不满，
 * 越靠边越透。所以插图区必须往里缩一格（x 7..380、y 5..150）才算真正不透明。
 */
const BANNER_W = 388
const BANNER_H = 164
/** 插图区（源像素）：x 7..380 = 374 宽，y 5..150 = 146 高 */
const BANNER_INSET_X = 7
const BANNER_INSET_TOP = 5
const BANNER_CROP_W = 374
const BANNER_CROP_H = 146

export interface StoryTooltipProps {
  /** 触发元素的视口矩形；`null`（未悬停）时整块不渲染 */
  anchor: DOMRect | null
  /** 预览图素材名（ennead friendlyName）；空则不渲染图 */
  image?: string | null
  /** 编号（`01` / `幕间 上` / `终局`），青色粗体；没有就只出名 */
  code?: string
  /** 标题（关卡名 / 篇目名） */
  title?: string
  /** 时间胶囊文本 */
  time?: string
  /** 一句话简介 */
  desc?: string
  /** 追加在末尾的补充行（线路图的「无剧本存档」提示） */
  extra?: React.ReactNode
}

/**
 * `banner_*`（388×164 章横幅 / 故事集横幅）是带硬边框的「卡面」，不是纯插图。
 *
 * 做法：把素材**按像素**放大后再平移，让插图区（x 7..380、y 5..150）正好铺满整个 16:9
 * 图框。裁掉的是「框」本身，而不是把整张卡硬塞进比例不对的图框里，所以四边都不会露白线。
 *
 * 为什么不再用 `object-fit: cover` + `clip-path`：
 * - `cover` 只负责把「源图边界」对齐图框，它不知道这 6px 边框是要丢的；两边 16:9 的账
 *   算下来，边角必然剩几个像素的框（实测 `#BEC0C5 → #0C1425`，正好是白线 + 深蓝描边），
 *   换多少个百分比的 `clip-path` 只是把这份误差挪个位置；
 * - 插图区 374×146 与 16:9 只差 0.5%，按比例拉伸让四边干净，肉眼看不出来，比露一条
 *   浅色线划算。
 *
 * 图框底色是**实心** `--color-ss-deep`（`#1d3a80`）：`rounded-[5px]` 的圆弧处素材盖不满，
 * 靠它兜底才不会透出浮层的半透明底。
 */
function BannerPreview(props: { asset: string }) {
  // 插图区 → 图框的放大倍数
  const scaleX = BANNER_W / BANNER_CROP_W
  const scaleY = BANNER_H / BANNER_CROP_H

  return (
    <div
      className="relative mb-1.5 aspect-video w-full overflow-hidden rounded-[5px] bg-[#1d3a80]"
      data-banner-preview
    >
      <img
        src={enneadAssetUrl(props.asset)}
        alt=""
        className="absolute left-0 top-0 block max-w-none"
        style={{
          // 百分比按「图框尺寸」解析：放大后的像素尺寸 = 图框 × scale
          width: `calc(100% * ${scaleX})`,
          height: `calc(100% * ${scaleY})`,
          // 平移量同理：要左移/上移的像素数 ÷ 插图区尺寸 = 图框宽高的百分比
          marginLeft: `calc(-100% * ${BANNER_INSET_X / BANNER_CROP_W})`,
          marginTop: `calc(-100% * ${BANNER_INSET_TOP / BANNER_CROP_H})`,
        }}
        data-banner-image
      />
    </div>
  )
}

export function StoryTooltip(props: StoryTooltipProps) {
  const { anchor, code, title, time, desc, extra } = props
  const asset = props.image ?? null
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
      {asset !== null && asset !== '' && <Preview key={asset} asset={asset} />}
      <div className="flex items-baseline gap-1">
        {code !== undefined && code !== '' && <span className="text-sm font-black text-ss-cyan">{code}</span>}
        <span className="min-w-0 truncate text-xs font-bold">{title ?? ''}</span>
      </div>
      {time !== undefined && time !== '' && (
        <div className="mt-1">
          <TimePill text={time} />
        </div>
      )}
      {desc !== undefined && desc !== '' && <p className="mt-1 text-[13px] leading-snug text-white/80">{desc}</p>}
      {extra}
    </div>,
    document.body,
  )
}

/**
 * 预览图：一块 16:9 的图框，两种素材两种裁法。
 *
 * - `banner_*` 走 `BannerPreview`：按像素裁掉卡面自带的边框 + 白线 + 投影留白，
 *   剩下的插图区放大铺满图框。
 * - 其余素材（`ep_character_*` 254×131、`outfit_*_d` 502×222 等）四边就是画面本身，
 *   直接 `object-cover` 铺满：裁掉一点点边缘比上下留白更像游戏内截图。
 *
 * 加载前保持透明、失败整块不渲染 —— hover 没有图好过一个破图框。
 * 换图时靠外层 `key` 重建组件，加载态自然归零，不用 effect 去 setState。
 */
function Preview(props: { asset: string }) {
  if (props.asset.startsWith('banner_')) return <BannerPreview asset={props.asset} />
  return <PhotoPreview asset={props.asset} />
}

function PhotoPreview(props: { asset: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return null

  return (
    <div className="relative mb-1.5 aspect-video w-full overflow-hidden rounded-[5px]">
      <img
        src={enneadAssetUrl(props.asset)}
        alt=""
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </div>
  )
}
