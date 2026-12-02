import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'

import { cn } from '@/lib/cn'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { StoryTooltip } from '@/core/ui/primitives/story-tooltip'
import { BannerImage } from '@/core/ui/primitives/banner-image'
import { enneadAssetUrl } from '@/core/assets/cdn'

import type { CollectionGroups, StorySet, StorySetItem } from './story-groups'
import type { MainlineNodeInfo } from '@/core/queries/useLibrary'
import { useHoverAnchor } from './useHoverAnchor'

/**
 * 浮层要用的篇目旁证。主线有两路来源，所以除了节点信息还要带上级名：
 * 线路图 `mainline-topo.json` 没有收录全部主线篇目（实测 227 篇里 73 篇不在图里，
 * 含整个序章），这些篇目退化成「章名 + 篇名」的文字卡，不出图也不编编号。
 */
export interface RowHoverInfo {
  node?: MainlineNodeInfo
  /** 上级卡片名（章名 / 旅人名 / 故事集名），兜底当浮层副标 */
  groupTitle?: string
}

/**
 * 剧情合集卡片墙（分类页主体）。
 *
 * **卡片头是合集专属的，不复用任何既有标题族**：
 * 主线选章那一族（`StoryCard` 的章名条、`SectionBar` 的分节条：深蓝渐变 + 斜切 `skewX(-10deg)`
 * + ✦ 青色前缀）语义是「一章主线 / 一个游戏分节」，套到「一个篇目集合」上会被读成主线章节。
 * 这里改用中性浅蓝灰底 `ss-set-head` + 左侧家族色竖条 `set.colorInk` + 主色深蓝标题，
 * 识别靠家族色而不是斜切造型（令牌与理由见 `src/index.css` 的「合集卡片专属色」）。
 *
 * 其余仍走全站既有语言：白卡 `GamePanel` 同款壳（`bg-ss-card` + `border-ss-card-border`
 * + `rounded-game` + `shadow-game`）、正文 `text-ss-ink` + `ss-row-line` 细分隔线、
 * hover 上 `bg-ss-tint`、行尾 `commandCount` 句数。
 */
export function CollectionCards(props: {
  groups: CollectionGroups
  /** 主线篇目 id → 线路图节点旁证（编号 / 简介 / 横幅 / 时间）；其它分类传空表 */
  hoverById?: Readonly<Record<string, MainlineNodeInfo>>
  // 是否出图（主线侧边竖版海报 / 诺瓦异闻卡面图）；缺省 true，关掉后卡片只剩卡头 + 篇目列表
  showPoster?: boolean
  className?: string
}) {
  const { groups } = props
  const hoverById = props.hoverById ?? EMPTY_HOVER
  const showPoster = props.showPoster ?? true
  if (groups.sets.length === 0) {
    return <p className="text-sm text-ss-ink-soft">该分类暂无篇目。</p>
  }
  return (
    <MasonryGrid
      sets={groups.sets}
      accent={groups.colorInk}
      hoverById={hoverById}
      showPoster={showPoster}
      className={props.className}
    />
  )
}

const EMPTY_HOVER: Readonly<Record<string, MainlineNodeInfo>> = {}

/**
 * 行优先瀑布流。
 *
 * 不能用 CSS multi-column：`columns-*` 是**先填满一列**再排下一列，读起来是竖着走的
 * （1 2 3 4 / 5 6 7 …），用户明确要求「从上到下、从左到右」。想要行优先又不想回到
 * grid 的等高空洞，只能自己分列：测量每张卡的高度，按最短列落位（贪心 masonry），
 * 然后把卡片搬进对应列——**行优先是卡片 DOM 顺序的保证，短列落位是视觉紧凑的保证**。
 *
 * 分列容器一律用 `flex` + 列 `min-w-0 flex-1`，**不要用绝对定位**：曾经三列模式用
 * `xl:absolute xl:top-0` + `calc` 偏移，结果分列容器是 `static`，三列全都脱离文档流，
 * 外层高度塌成 0、绝对定位的包含块退回初始包含块——分列墙直接骑到页面顶部，盖住了
 * 导航和分类切换器（用户报的「界面样式炸了」就是这么来的）。
 *
 * 断点只影响**列数**，不在列容器上写 `sm:` / `xl:` 变体，避免 JS 的列数和 CSS 断点
 * 各说各话。
 *
 * 测量细节：
 * - 列都在文档流里（flex 子项），所以一列的总高度能直接量；
 * - 列宽由父容器定，卡片用 `ResizeObserver` 量**最外层元素**（`offsetHeight`），
 *   不量内部节点，免得把 margin 漏掉 —— 列间空隙用列的 `gap-4` 给；
 * - 未测量时先塞第 0 列（反正首帧会被立刻纠正），跨断点时只保留已测高度、重新分配即可。
 */
function MasonryGrid(props: {
  sets: StorySet[]
  accent: string
  hoverById: Readonly<Record<string, MainlineNodeInfo>>
  showPoster: boolean
  className?: string
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [cols, setCols] = useState(1)
  const [heights, setHeights] = useState<Record<string, number>>({})

  // 断点：innerWidth < 640 → 1 列，< 1280 → 2 列（`sm:`），否则 3 列（`xl:`）
  useEffect(() => {
    const read = (): void => {
      const w = window.innerWidth
      setCols(w >= 1280 ? 3 : w >= 640 ? 2 : 1)
    }
    read()
    window.addEventListener('resize', read)
    return () => {
      window.removeEventListener('resize', read)
    }
  }, [])

  // 高度测量：每张卡一个 observer，卡内换分类重挂时自动重连
  useLayoutEffect(() => {
    const root = wrapRef.current
    if (root === null) return
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-masonry-card]'))
    if (nodes.length === 0) return

    const measure = (): void => {
      setHeights((prev) => {
        let changed = false
        const next = { ...prev }
        for (const el of nodes) {
          const key = el.dataset.masonryCard
          if (key === undefined) continue
          const h = el.offsetHeight
          if (h > 0 && next[key] !== h) {
            next[key] = h
            changed = true
          }
        }
        return changed ? next : prev
      })
    }

    measure()
    const ro = new ResizeObserver(measure)
    for (const el of nodes) ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [props.sets])

  const columns = useMemo(() => {
    if (cols === 1) return [props.sets]
    const buckets: StorySet[][] = Array.from({ length: cols }, () => [])
    const used: number[] = Array.from({ length: cols }, () => 0)
    for (const set of props.sets) {
      // 最短列优先；同高取靠左，保证稳定、可预测
      let target = 0
      for (let i = 1; i < cols; i++) {
        if (used[i] < used[target]) target = i
      }
      buckets[target].push(set)
      used[target] += (heights[set.key] ?? 0) + CARD_GAP
    }
    return buckets
  }, [props.sets, cols, heights])

  const renderCard = (set: StorySet): React.ReactElement => {
    const kind = cardKind(set, props.showPoster)
    if (kind === 'side') {
      return (
        <ChapterPosterCard
          key={set.key}
          set={set}
          accent={props.accent}
          hoverById={props.hoverById}
          data-masonry-card={set.key}
        />
      )
    }
    if (kind === 'top') {
      return (
        <TopBannerCard
          key={set.key}
          set={set}
          accent={props.accent}
          hoverById={props.hoverById}
          data-masonry-card={set.key}
        />
      )
    }
    return (
      <StorySetCard
        key={set.key}
        set={set}
        accent={props.accent}
        hoverById={props.hoverById}
        data-masonry-card={set.key}
      />
    )
  }

  if (cols === 1) {
    return (
      <div ref={wrapRef} className={cn('space-y-4', props.className)}>
        {props.sets.map(renderCard)}
      </div>
    )
  }

  return (
    <div ref={wrapRef} className={props.className}>
      <div className="flex items-start gap-4">
        {columns.map((bucket, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-4">
            {bucket.map(renderCard)}
          </div>
        ))}
      </div>
    </div>
  )
}

/** 卡片之间的纵向间距（`gap-4`），分列估高用 */
const CARD_GAP = 16

/** 海报列表卡的固定高度（`h-72`）：左侧海报栏按竖版画幅恰好铺满 */
const POSTER_CARD_H = 'h-72'

/**
 * 主线卡左侧竖版海报栏的宽度：固定 `w-32`（128px），明显窄于右侧列表栏（卡片约 360px 宽，海报只占三分之一强）——不是海报与目录五五分。
 * 海报按「画面区铺满栏高」渲染（见 `StagePoster`），栏宽只决定看到画面多少，不决定边框露不露出来，所以这里敢写死宽度。
 */
const STAGE_POSTER_W = 'w-32'

/**
 * TJ 长条立绘的侧栏高度：全身像按栏宽铺满会高出一倍，顶对齐后只露上面一半（头 + 躯干）。
 * 高度定死在这儿，避免侧栏随图撑成一条长条。
 */
const STRIP_POSTER_H = 'h-44'

/**
 * TJ 立绘的额外放大倍数（`transform: scale`，原点顶部）：322×787 的全身像按栏宽缩放后
 * 人物偏小、四周留白多，放大约三成才是「半身像」的观感。
 */
const STRIP_ZOOM = 'scale-[1.3]'

/**
 * 章节竖版素材（`chapter_stage_*`）的**画面区**：真正的插画在源图里的矩形。
 * 素材自带一圈外框（描边 / 白拱留白），这里记源图坐标而不是按容器百分比裁（那套比例按当时某个栏宽算死，栏宽一变框就露出来）：`<img>` 保持源图比例、高度给百分比，再用 `clip-path: inset()`（百分比相对 img 自己的盒子，与源图等比 ⇒ 精确对应源图像素）把外框切掉；数值是 PNG 铺 canvas 逐像素扫出来的（416×615 家族上/左/右 9px、下 18px；390×667 家族上/左 32px、右侧到 x=364、底部软淡出不切）。
 */
interface StagePicture {
  // 源图宽高
  srcW: number
  srcH: number
  // 画面区左上角（源图坐标）
  picLeft: number
  picTop: number
  // 画面区右下角（源图坐标，不含）
  picRight: number
  picBottom: number
  // 渲染高度占栏高的百分比：要画面区既铺满栏高又盖满栏宽，否则栏边会露出被切掉的框那一圈底色
  heightPct: number
}

const STAGE_PICTURE_416: StagePicture = {
  srcW: 416,
  srcH: 615,
  picLeft: 9,
  picTop: 9,
  picRight: 407,
  picBottom: 597,
  heightPct: 104.6,
}
const STAGE_PICTURE_390: StagePicture = {
  srcW: 390,
  srcH: 667,
  picLeft: 32,
  picTop: 32,
  picRight: 364,
  picBottom: 667,
  heightPct: 110,
}

/** 390×667 家族（白拱留白版）；其余走 416×615 家族默认值 */
const STAGE_PICTURE_390_NAMES = new Set(['chapter_stage_SP1', 'chapter_stage_10001'])

function stagePicture(name: string): StagePicture {
  return STAGE_PICTURE_390_NAMES.has(name) ? STAGE_PICTURE_390 : STAGE_PICTURE_416
}

/**
 * 侧边竖版海报（纯图）：`<img>` 绝对定位、保持源图比例、高度按百分比给，`clip-path` 把画面区以外的外框切掉（百分比相对 img 自己的盒子 = 源图像素）。
 * 位移要和裁切配套：`clip-path` 只是把框**藏起来**，不会把画面挪上来——纵向补 `translateY(-上切%)` 把画面区上沿对到栏顶（否则栏顶留一条缝），横向补 `translateX(-画面区中心%)`（390 家族的画区并不居中，中心在 50.77%）。
 */
function StagePoster(props: { name: string; alt?: string; onError?: () => void }) {
  const { name, alt = '' } = props
  const m = stagePicture(name)
  const pct = (v: number, total: number) => (v / total) * 100
  const topInset = pct(m.picTop, m.srcH)
  const leftInset = pct(m.picLeft, m.srcW)
  const rightInset = pct(m.srcW - m.picRight, m.srcW)
  const bottomInset = pct(m.srcH - m.picBottom, m.srcH)
  const centerPct = pct(m.picLeft + m.picRight, 2 * m.srcW)
  return (
    <img
      src={enneadAssetUrl(name)}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={props.onError}
      className="absolute left-1/2 top-0 max-w-none select-none"
      style={{
        height: `${m.heightPct}%`,
        clipPath: `inset(${topInset}% ${rightInset}% ${bottomInset}% ${leftInset}%)`,
        transform: `translate(-${centerPct}%, -${topInset}%)`,
      }}
    />
  )
}

/**
 * 卡片形态：`side` = 左侧竖版海报（主线组 `chapter_stage_XX`、旅人剧情 / 员工手册组 `head_*_XL`）、
 * `top` = 顶部横幅（诺瓦异闻组 `banner_StorySet_*`、秘纹故事组 `outfit_*_d`）、`plain` = 无图。
 * 关掉「海报」开关时一律降级成 `plain`：不是换一张版式，是同一张卡少一块图。
 */
function cardKind(set: StorySet, showPoster: boolean): 'side' | 'top' | 'plain' {
  if (!showPoster) return 'plain'
  if (set.stageImage !== undefined || set.portrait !== undefined) return 'side'
  if (set.banner !== undefined) return 'top'
  return 'plain'
}

/**
 * 卡片头（三种形态共用）：浅蓝灰底 + 左侧家族色竖条 + 合集名 + 副标 + 篇数胶囊。
 * 结构语义走 shadcn 原语（CardHeader / CardTitle / CardDescription / CardAction），皮肤走全站令牌。
 */
function SetHead(props: { set: StorySet; accent: string }) {
  const { set, accent } = props
  return (
    <CardHeader className="relative shrink-0 border-b border-ss-set-head-edge bg-ss-set-head py-2.5 pl-4 pr-3">
      {/* 家族色竖条用内联 style：颜色来自分类元数据，不是静态类名 */}
      <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full" style={{ backgroundColor: accent }} aria-hidden />
      <CardTitle className="truncate text-base font-semibold leading-snug" title={set.title}>
        {set.title}
      </CardTitle>
      {set.subtitle !== undefined && set.subtitle !== '' && (
        <CardDescription className="truncate text-xs leading-snug text-muted-foreground" title={set.subtitle}>
          {set.subtitle}
        </CardDescription>
      )}
      <CardAction className="flex flex-col-reverse items-end gap-1">
        {set.era !== undefined && set.era !== '' && (
          <span className="text-[11px] font-medium leading-none tabular-nums text-ss-ink-faint" title={set.era}>
            {set.era}
          </span>
        )}
        <span className="rounded-pill border border-border bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
          {set.items.length} 篇
        </span>
      </CardAction>
    </CardHeader>
  )
}

/**
 * 侧边海报栏：三种素材三种画法。
 *
 * - `stage` = 主线章节竖图（`chapter_stage_XX`），素材自带外框，按画面区裁（`StagePoster`）；
 * - `portrait` = 人物立绘，**按栏宽铺满、原比例不裁**（旅人剧情 `head_*_XL`，290×372 半身像）；
 * - `strip` = 员工手册的全身立绘（`head_npc*_TJ`，322×787 竖长条），**只取中段**：
 *   整条塞进侧栏会把人拉成一根细长条，所以横向取中间一半、纵向取上半身（头 + 躯干）。
 *
 * 立绘素材未必人人都有，图 404 时**整栏收掉**，不留一条空白竖栏；
 * 失败过的素材记进模块级集合，重渲染不再重复请求。
 */
const FAILED_POSTERS = new Set<string>()

function SidePoster(props: {
  name: string
  kind: 'stage' | 'portrait' | 'strip'
  alt: string
  /** 可点进第一篇时的链接 */
  to?: string
  /** 海报加载失败（素材不存在）：整张卡退回无图版式 */
  onFail?: () => void
}) {
  // 素材名变化时由调用方给 key 重新挂载，失败状态自然复位（不用 effect 改 state）
  const [failed, setFailed] = useState(false)
  if (failed || FAILED_POSTERS.has(props.name)) return null
  const fail = (): void => {
    FAILED_POSTERS.add(props.name)
    setFailed(true)
    props.onFail?.()
  }
  const img =
    props.kind === 'stage' ? (
      <StagePoster name={props.name} onError={fail} />
    ) : (
      <PortraitPoster
        name={props.name}
        fit={props.kind === 'strip' ? 'strip' : 'width'}
        onError={fail}
      />
    )
  // 立绘按原比例铺宽后比侧栏矮，纵向居中才不像「贴顶的小图」；TJ 长条按上半身取段，贴顶。
  const centered = props.kind === 'portrait'
  return (
    <div
      className={cn(
        'relative flex shrink-0 flex-col overflow-hidden bg-ss-card',
        centered && 'justify-center',
        // TJ 是绝对定位（不撑高度），侧栏得自己给一段高度，露出上半身那一段
        props.kind === 'strip' && STRIP_POSTER_H,
        STAGE_POSTER_W,
      )}
    >
      {props.to !== undefined ? (
        <Link
          to={props.to}
          aria-label={`阅读 ${props.alt}`}
          className={cn('block size-full', centered && 'flex flex-col justify-center')}
        >
          {img}
        </Link>
      ) : (
        img
      )}
    </div>
  )
}

/**
 * 人物立绘：两种铺法。
 *
 * - `width`（旅人剧情 `head_*_XL`）：按侧栏宽度铺满、保持原比例，不做裁切——
 *   主线那套「按画面区裁」是章节竖图专用（素材自带外框），立绘没有框，套上去只会把人物切掉两边；
 * - `strip`（员工手册 `head_npc*_TJ`）：竖长条全身像，**按栏宽铺满后只取上面一半**
 *   （`object-cover` + `object-top`）：全身像按宽度缩放会高出一倍，顶对齐裁掉下半身，
 *   露出的就是头 + 躯干。
 */
function PortraitPoster(props: { name: string; fit: 'width' | 'strip'; onError?: () => void }) {
  if (props.fit === 'strip') {
    // 全身竖长条只取上面一半：按栏宽铺满后纵向从顶部开始裁，露出头 + 躯干
    return (
      <img
        src={enneadAssetUrl(props.name)}
        alt=""
        loading="lazy"
        draggable={false}
        onError={props.onError}
        className={cn('absolute inset-0 size-full origin-top object-cover object-top', STRIP_ZOOM)}
      />
    )
  }
  return (
    <img
      src={enneadAssetUrl(props.name)}
      alt=""
      loading="lazy"
      draggable={false}
      onError={props.onError}
      className="block h-auto w-full"
    />
  )
}

/**
 * 主线侧边海报卡：**卡头整行置顶**，卡头下面是分栏——左侧窄竖版海报（`chapter_stage_XX`）+ 右侧可滚动篇目列表。
 * 海报是**纯图**（选章那套章号白条 / 章名深蓝条是选章控件的语义，档案库的章名已写在卡头上，再叠一遍既重复又压住立绘）；素材自带的边框由 `StagePoster` 按画面区裁掉，只有主线组有侧图（`stageImage`），其它分类走 `TopBannerCard` / `StorySetCard`。
 */
function ChapterPosterCard(props: {
  set: StorySet
  accent: string
  hoverById: Readonly<Record<string, MainlineNodeInfo>>
  'data-masonry-card'?: string
}) {
  const { set, accent } = props
  const first = set.items[0]
  // 侧海报：主线用章节竖图，旅人剧情 / 员工手册用人物立绘
  const poster =
    set.stageImage !== undefined
      ? { name: set.stageImage, kind: 'stage' as const }
      : set.portrait !== undefined
        ? { name: set.portrait, kind: set.portrait.includes('_TJ') ? ('strip' as const) : ('portrait' as const) }
        : undefined
  // 立绘素材未必存在（NPC 员工手册只有 133 有）：图加载失败就整张卡退回无图版式，
  // 否则留下一张固定高度、半张卡空白的壳。
  const [posterFailed, setPosterFailed] = useState(false)
  // 已经失败过的素材（别的卡片先踩到）直接按缺图处理，不必再发一次请求
  const posterMissing = posterFailed || (poster !== undefined && FAILED_POSTERS.has(poster.name))

  if (posterMissing) {
    return (
      <StorySetCard
        set={set}
        accent={accent}
        hoverById={props.hoverById}
        data-masonry-card={props['data-masonry-card']}
      />
    )
  }

  return (
    <Card
      data-masonry-card={props['data-masonry-card']}
      className={cn(
        'flex flex-col overflow-hidden bg-ss-card transition-shadow hover:shadow-pop',
        // 主线章卡固定高度（篇目多、列表内部滚动）；立绘卡按内容自适应——
        // 旅人立绘按宽铺满只有半栏高，卡片再压 h-72 就多出一大片空白
        poster?.kind === 'stage' ? POSTER_CARD_H : undefined,
      )}
    >
      {/* 卡头整行：横跨卡片全宽，固定在最上面（不是挤在右栏顶部） */}
      <SetHead set={set} accent={accent} />

      {/* 卡头下面是分栏：左侧窄海报 + 右侧篇目列表 */}
      <div className="flex min-h-0 flex-1">
        {/* 左：侧边竖版海报。有首篇才可点（进第一篇）——不是选章控件，不给选中态 */}
        {/*
          栏底色用卡片的白色（`bg-ss-card`），不要用深蓝渐变：素材画面区自己带透明像素（390 家族底部是软淡出），底下留深色会出现一条半透明的脏边。
        */}
        {poster !== undefined && (
          <SidePoster
            key={poster.name}
            name={poster.name}
            kind={poster.kind}
            alt={set.title}
            to={first !== undefined ? `/reader?story=${encodeURIComponent(first.id)}` : undefined}
            onFail={() => setPosterFailed(true)}
          />
        )}

        {/* 右：可滚动篇目列表 */}
        <ul className="min-w-0 flex-1 divide-y divide-ss-row-line overflow-y-auto py-1">
          {set.items.map((it) => (
            <StoryRow
              key={it.id}
              item={it}
              accent={accent}
              showTitle={set.items.length === 1}
              info={{ node: props.hoverById[it.id], groupTitle: set.title }}
              groupBanner={set.banner}
            />
          ))}
        </ul>
      </div>
    </Card>
  )
}

/**
 * 卡面图在上方的卡片（诺瓦异闻选章图 `banner_StorySet_NN`、秘纹故事 `outfit_*_d`、活动期横幅）：
 * 横图铺在卡片最上方，下面才是卡头与篇目列表——与主线「侧边竖图」版互为镜像，但两种图不共用组件（素材比例与裁切方式都不同）。
 * 素材是**带硬边框的卡面**（描边 + 白线 + 底部投影留白），直接铺会露框，裁法统一走 `BannerImage`（放大 113.5% + 上移 4.1%）。
 *
 * **卡面图跟卡片圆角走，不透出页面背景**：卡片本体保留 1px 浅色描边（`ss-card-border`）与 10px 圆角（全站卡片统一样式）。
 * 卡片的 `overflow-hidden` 会把子元素按「圆角减掉描边宽度」= 9px 的圆弧裁掉——
 * 海报是矩形，直接铺就被切掉两角，切口处露页面背景（看着像「海报右上角缺了一块、透明的」，
 * 用户报的“右边还是透明的”）。所以海报框自己带上**同半径的圆角**（9px）：
 * 裁切弧与卡片裁切弧完全重合 → 卡片不再切它，两角露出的是海报框自己的底色，不是页面背景。
 *
 * 海报框底色用卡片白（`bg-ss-card`）而不是深蓝：秘纹插画 `outfit_*_d` 自带透明留白与圆角，
 * 底色是白时它像一张贴在白卡上的圆角照片；深蓝会在插画四周留一圈蓝边。
 */
function TopBannerCard(props: {
  set: StorySet
  accent: string
  hoverById: Readonly<Record<string, MainlineNodeInfo>>
  'data-masonry-card'?: string
}) {
  const { set, accent } = props
  const first = set.items[0]
  const [bannerFailed, setBannerFailed] = useState(false)

  return (
    <Card
      data-masonry-card={props['data-masonry-card']}
      className="overflow-hidden bg-ss-card transition-shadow hover:shadow-pop"
    >
      {/* 卡面图在**上**：有素材才出图，点击进该组第一篇；失败后不再占位 */}
      {set.banner !== undefined && first !== undefined && !bannerFailed && (
        <Link
          to={`/reader?story=${encodeURIComponent(first.id)}`}
          aria-label={`阅读 ${set.title}`}
          className="block"
        >
          {/* 圆角与卡片的裁切弧对齐（卡片圆角 10px − 1px 描边 = 9px）：卡片不会再切掉海报两角 */}
          <div className="relative aspect-[21/9] w-full overflow-hidden rounded-t-[calc(var(--radius-game)-1px)] border-b border-ss-row-line bg-ss-card">
            <BannerImage
              asset={set.banner}
              alt={set.title}
              loading="lazy"
              fit={set.bannerFit}
              onError={() => setBannerFailed(true)}
            />
          </div>
        </Link>
      )}

      <SetHead set={set} accent={accent} />

      <ul className="divide-y divide-ss-row-line py-1">
        {set.items.map((it) => (
          <StoryRow
            key={it.id}
            item={it}
            accent={accent}
            showTitle={set.items.length === 1}
            info={{ node: props.hoverById[it.id], groupTitle: set.title }}
            groupBanner={set.banner}
          />
        ))}
      </ul>
    </Card>
  )
}

function StorySetCard(props: {
  set: StorySet
  accent: string
  hoverById: Readonly<Record<string, MainlineNodeInfo>>
  'data-masonry-card'?: string
}) {
  const { set, accent } = props
  // 只有一行时不必再在 hover 提示截断的内容，标题本身就是完整信息
  const single = set.items.length === 1

  // 结构语义走 shadcn 原语（Card/CardHeader/CardTitle/CardDescription/CardAction），
  // 皮肤全走全站令牌；行列表用 `divide-ss-row-line` 分隔——ui-spec §12.14
  // 「静态白底 + ss-row-line 分隔」在本文件初版就漏了，这里补上。
  return (
    <Card
      data-masonry-card={props['data-masonry-card']}
      className="overflow-hidden bg-ss-card transition-shadow hover:shadow-pop"
    >
      {/* 卡头：浅蓝灰底 + 左侧家族色竖条（与侧图版 / 图在上版共用 `SetHead`） */}
      <SetHead set={set} accent={accent} />

      <ul className="divide-y divide-ss-row-line py-1">
        {set.items.map((it) => (
          <StoryRow
            key={it.id}
            item={it}
            accent={accent}
            showTitle={single}
            info={{ node: props.hoverById[it.id], groupTitle: set.title }}
            groupBanner={set.banner}
          />
        ))}
      </ul>
    </Card>
  )
}

/**
 * 一行篇目。单独成组件是因为 hover 预览要用到 `useHoverAnchor`（hook 不能在 map 里调）。
 *
 * 浮层内容三路合并：`preview`（按 id 推导的 CG / 异闻素材）+ 主线节点旁证（编号、简介、横幅、时间）
 * + 兜底（组横幅当预览图、篇目摘要 / 上级组名当简介）。
 * 主线没有按篇的素材，借该章横幅 `banner_avg_chapterX` 当预览图；
 * 线路图未收录的篇目（序章等）没有编号，就用摘要或章名把浮层撑起来，不出图也不编内容。
 *
 * 浮层本身用全站共用的 `StoryTooltip`，与主线线路图是同一个组件 —— 不要再在这里
 * 另写一份，两边一旦各写各的就会飘（横幅描边的裁法、夹取边界、翻转阈值都曾各不相同）。
 */
function StoryRow(props: {
  item: StorySetItem
  accent: string
  showTitle: boolean
  info: RowHoverInfo
  /** 整组共用横幅（主线章横幅）：本行没有自己的素材时兜底 */
  groupBanner?: string
}) {
  const { item, accent, showTitle, info } = props
  const { anchor, triggerProps } = useHoverAnchor()
  const node = info.node

  return (
    <li>
      <Link
        to={`/reader?story=${encodeURIComponent(item.id)}`}
        title={showTitle ? item.name : undefined}
        className="group/row flex items-center gap-2 px-3 py-2 text-[13px] text-ss-ink transition-colors hover:bg-muted hover:text-ss-primary-deep focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        {...triggerProps}
      >
        <span
          className="size-1 shrink-0 rounded-full"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate">{item.name}</span>
        {item.lines !== undefined && item.lines > 0 && (
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ss-ink-faint">
            {item.lines} 句
          </span>
        )}
      </Link>
      <StoryTooltip
        anchor={anchor}
        image={item.preview ?? node?.banner ?? null}
        fallbackImage={props.groupBanner ?? null}
        code={node?.code}
        title={item.name}
        time={node?.time}
        desc={node?.desc ?? item.summary ?? info.groupTitle}
      />
    </li>
  )
}

/**
 * 分类切换条：直接用既有 `PillTabs`（选中主色深蓝 / 未选白底），后面跟选中分类的组数。
 *
 * 八个分类全部平铺、不做「更多」折叠——总数固定就八个，塞进下拉框反而多一次点击；
 * 窄屏时整条横向滚动。计数单独渲染在胶囊右侧，避免把 PillTabs 改造成「带徽章」版本。
 */
export function CollectionSwitcher<T extends string>(props: {
  items: Array<{ key: T; label: string; count: number }>
  value: T
  onChange: (v: T) => void
}) {
  const items = useMemo(() => props.items, [props.items])
  if (items.length === 0) return null

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <PillTabs
        items={items.map((it) => ({ value: it.key, label: it.label }))}
        value={props.value}
        onChange={props.onChange}
      />
      {/* 计数：跟当前选中项对齐，显示该分类的组数 */}
      <span className="shrink-0 rounded-pill bg-white/15 px-2 py-0.5 font-mono text-[11px] tabular-nums text-white/85">
        {items.find((it) => it.key === props.value)?.count ?? 0}
      </span>
    </div>
  )
}

/**
 * 「海报」开关（统计条行尾）：控制档案库卡片是否出图（主线侧边竖版海报 / 诺瓦异闻卡面图）；文案固定「海报」+ 眼睛图标，状态交给 `aria-pressed`（写成「隐藏海报 / 显示海报」会和它打架，读屏用户会听反）。
 * **不记忆**（只活在页面状态里，刷新回默认出图）；高度必须和统计条胶囊**完全一致**（两边 `px-3 py-1 text-[13px] font-bold`，行盒同高 ⇒ 同为 27.5px），描边要么别画、要么用**内描边**（`ring` 画在盒子外面，贴深蓝底上多出上下各 1px，看上去就是「比统计条高了一点」）。
 */
export function PosterToggle(props: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => props.onChange(!props.on)}
      aria-pressed={props.on}
      title={props.on ? '隐藏卡片配图' : '显示卡片配图'}
      className="flex shrink-0 items-center gap-1.5 rounded-pill bg-white/15 px-3 py-1 text-[13px] font-bold text-white/90 shadow-game transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white/70"
    >
      {props.on ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
      海报
    </button>
  )
}

/**
 * 分类概览（统计条）。同样不使用 `SectionBar` 的分节条造型，
 * 而是「深蓝实心胶囊 + 家族色小圆点」一行，与下方卡头的浅底形成对照，
 * 也不与主线的章名条混淆。
 *
 * 不显示英文代号（`MAIN STORY` / `CG ART` …）：中文分类名已经在切换条上写清了，
 * 再挂一个全大写英文标签只是装饰性噪音，中文介面里也没有它的读者。
 * `action` 是统计条行尾的**页内操作位**（当前只有「海报」开关）：它属于「当前这一屏的显示偏好」，所以贴着统计条放，挂在分类切换条旁边会显得像全局设置。
 */
export function CollectionHeading({ groups, action }: { groups: CollectionGroups; action?: ReactNode }) {
  const text = `收录 ${groups.groupCount}${groups.groupNoun} · 共 ${groups.storyCount} 篇`
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-2 rounded-pill bg-ss-primary-deep px-3 py-1 text-[13px] font-bold text-white shadow-game">
        <span
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: groups.color }}
          aria-hidden
        />
        {text}
      </span>
      {groups.tagline !== '' && <span className="text-xs text-white/70">{groups.tagline}</span>}
      {action}
    </div>
  )
}
