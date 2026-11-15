import { useState } from 'react'
import { createPortal } from 'react-dom'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { BannerImage } from './banner-image'
import { TimePill } from './time-pill'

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
 * - 纵向按触发点离视口顶部够不够 `FLIP_MIN_TOP` 决定弹上还是弹下。
 *
 * ⚠️ 不要给浮层加 `pointer-events-none`：线路图原来那份没有，加了之后浮层不再接收鼠标，
 * 想悬停到浮层本身或点里面的东西都不可能。浮层能盖住邻行正是原设计的一部分。
 *
 * ⚠️ 预览图的裁法**一律照搬**原 `NodeTooltip`：`top: -4.1%` + `height: 113.5%` 撑高上移。
 * 这条规则不是风格偏好而是回归事故 —— 换过一版按素材像素算的
 * `width/height: calc(103.7%/112.3%)` + `margin` 写法，线路图本来不露白边反而坏了。
 * 素材到底怎么裁属于视觉，别在这里重新推导。
 *
 * ⚠️ 判「是不是卡面素材」要认**素材族**（`banner_*` 与 `ep_event_*_banner` 都是），
 * 只认前缀会让活动横幅走 `object-cover`，把卡面白描边留在框里（用户报的「tooltip 有白色边框」）。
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
 * 越靠边越透。
 *
 * 这份实测只用来解释「为什么必须放大裁掉边框」，**不要拿去另推一套百分比公式**——
 * 素材 388×164 与图框 16:9（1.875:1）差不到 0.2%，横向本来就不需要缩放；纵向放 113.5%
 * 后上下各溢出约 6.2% 框高，恰好盖住 9px 描边 + 投影留白，再把整图往上提 4.1% 就是
 * 原来那套写法。曾经按像素另算过 `calc(103.7%/112.3%)` + `margin`，结果线路图反而露白边。
 *
 * 裁法本体已经抽成 `banner-image.tsx` 的 `BannerImage`（档案库「图在上」卡片也用同一份）。
 */

export interface StoryTooltipProps {
  /** 触发元素的视口矩形；`null`（未悬停）时整块不渲染 */
  anchor: DOMRect | null
  /** 预览图素材名（ennead friendlyName）；空则不渲染图 */
  image?: string | null
  /** 主图加载失败时改用的兜底图（如活动期次横幅）；缺省则失败即不渲染图 */
  fallbackImage?: string | null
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
 * 做法沿用线路图 `NodeTooltip` 原来那套（实测能把四边描边一起推出框外）：
 * **只按高度缩放 + 上移**，宽度靠 `left: 50%` 居中对齐。
 *
 * ```css
 * position: absolute;
 * left: 50%;             // 水平居中
 * top: -4.1%;
 * height: 113.5%;        // 撑高后上下边框溢出框外
 * max-width: none;
 * transform: translateX(-50%);
 * ```
 *
 * 为什么不用 `object-fit: cover` + `clip-path`：`cover` 只把「源图边界」对齐图框，
 * 它不知道这 6px 边框是要丢的，16:9 的账算下来边角必然剩几个像素的白线 + 深蓝描边
 * （实测 `#BEC0C5 → #0C1425`）；换多少个百分比的 `clip-path` 只是把误差挪个位置。
 *
 * 图框底色用**实心** `--color-ss-deep`（`#1d3a80`）：`rounded-[5px]` 的圆弧处素材盖不满，
 * 靠它兜底才不会透出浮层的半透明底。
 */
function BannerPreview(props: { asset: string; onError?: () => void }) {
  return (
    <div
      className="relative mb-1.5 aspect-video w-full overflow-hidden rounded-[5px] bg-[#1d3a80]"
      data-banner-preview
    >
      <BannerImage asset={props.asset} onError={props.onError} />
    </div>
  )
}

export function StoryTooltip(props: StoryTooltipProps) {
  const { anchor, code, title, time, desc, extra } = props
  const asset = props.image ?? props.fallbackImage ?? null
  if (anchor === null) return null

  const placeAbove = anchor.top > FLIP_MIN_TOP
  const left = Math.min(Math.max(anchor.left + anchor.width / 2, EDGE_X), window.innerWidth - EDGE_X)
  const style: React.CSSProperties = placeAbove
    ? { left, bottom: window.innerHeight - anchor.top + GAP }
    : { left, top: anchor.bottom + GAP }

  return createPortal(
    <div
      role="tooltip"
      className="fixed z-50 w-48 -translate-x-1/2 rounded-card bg-ss-deep/95 px-2.5 py-2 text-white shadow-pop ring-1 ring-white/20 backdrop-blur-sm"
      style={style}
    >
      {asset !== null && asset !== '' && (
        <Preview key={asset} asset={asset} fallback={props.fallbackImage ?? null} />
      )}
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
 * - 卡面族（`banner_*` / `ep_event_*_banner`）走 `BannerPreview`：按像素裁掉卡面自带的边框 + 白线 + 投影留白，
 *   剩下的插图区放大铺满图框。
 * - 其余素材（`ep_character_*` 254×131、`outfit_*_d` 502×222 等）四边就是画面本身，
 *   直接 `object-cover` 铺满：裁掉一点点边缘比上下留白更像游戏内截图。
 *
 * 加载前保持透明、失败整块不渲染 —— hover 没有图好过一个破图框。
 * 换图时靠外层 `key` 重建组件，加载态自然归零，不用 effect 去 setState。
 *
 * **主图挂了改用兜底图**（`fallback`）：活动篇目的逐篇插图并非每一篇都有素材
 * （游戏表里那几期压根没给逐篇图），逐篇图 404 时退到该期的卡面横幅，
 * 比整块空着强。兜底图也挂了就真的不渲染。
 */
function Preview(props: { asset: string; fallback?: string | null }) {
  // 主图挂了改用兜底图：换素材时整个组件按 `key` 重建（外层 `key={asset}`），状态自然归零
  const [src, setSrc] = useState(props.asset)
  const [failed, setFailed] = useState(false)

  if (failed) return null

  const onError = (): void => {
    const fb = props.fallback
    if (fb !== undefined && fb !== null && fb !== '' && fb !== src) setSrc(fb)
    else setFailed(true)
  }

  return isCardFrameAsset(src) ? (
    <BannerPreview key={src} asset={src} onError={onError} />
  ) : (
    <PhotoPreview key={src} asset={src} onError={onError} />
  )
}

/**
 * 是不是「卡面族」素材（四边带硬边框 + 白线 + 投影留白，必须按卡面裁法放大裁掉）。
 *
 * 判据是**素材族**而不是前缀：活动横幅叫 `ep_event_11100_banner`，不叫 `banner_…`，
 * 只认 `banner_` 前缀会让它掉进 `object-cover` 那条路——16:9 图框把 388×164 的卡面居中裁开后，
 * 素材上下那两道白线（y=3..4 / y=151..152）原样留在框里，就是用户报的「tooltip 有白色边框」。
 * 所以这里同时认「`banner_` 开头」与「`_banner` 结尾」两种写法。
 */
function isCardFrameAsset(asset: string): boolean {
  return asset.startsWith('banner_') || asset.endsWith('_banner')
}

function PhotoPreview(props: { asset: string; onError?: () => void }) {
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
        onError={() => {
          setFailed(true)
          props.onError?.()
        }}
      />
    </div>
  )
}
