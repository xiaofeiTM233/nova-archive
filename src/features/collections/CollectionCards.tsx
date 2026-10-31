import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

import { cn } from '@/lib/cn'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { StoryTooltip } from '@/core/ui/primitives/story-tooltip'
import { AssetImage } from '@/core/ui/primitives/asset-image'
import { StoryPoster } from '@/core/ui/primitives/story-card'
import { enneadAssetUrl } from '@/core/assets/cdn'

import type { CollectionGroups, StorySet, StorySetItem } from './story-groups'
import type { MainlineNodeInfo } from '@/features/library/useLibrary'
import { useHoverAnchor } from './useHoverAnchor'

/**
 * 浮层要用的篇目旁证。主线有两路来源，所以除了节点信息还要带上级名：
 * 线路图 `mainline-topo.json` 没有收录全部主线篇目（实测 227 篇里 73 篇不在图里，
 * 含整个第零章），这些篇目退化成「章名 + 篇名」的文字卡，不出图也不编编号。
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
  className?: string
}) {
  const { groups } = props
  const hoverById = props.hoverById ?? EMPTY_HOVER
  if (groups.sets.length === 0) {
    return <p className="text-sm text-ss-ink-soft">该分类暂无篇目。</p>
  }
  return (
    <MasonryGrid sets={groups.sets} accent={groups.colorInk} hoverById={hoverById} className={props.className} />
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

  const renderCard = (set: StorySet): React.ReactElement =>
    set.banner !== undefined ? (
      <PosterListCard
        key={set.key}
        set={set}
        accent={props.accent}
        hoverById={props.hoverById}
        data-masonry-card={set.key}
      />
    ) : (
      <StorySetCard
        key={set.key}
        set={set}
        accent={props.accent}
        hoverById={props.hoverById}
        data-masonry-card={set.key}
      />
    )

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

/** 海报列表卡的固定高度（`h-72`）：海报栏按 2/5 宽的竖版画幅恰好铺满 */
const POSTER_CARD_H = 'h-72'

/**
 * 海报 + 关卡列表的横向卡（固定高度，可进瀑布流）。
 *
 * 左 2/5 是**纯展示海报**（`StoryPoster`，游戏选章同款视觉：编号星饰 + 章号白条 +
 * 章名深蓝条；点击整块海报进该组第一篇——不是选章控件，不给选中态），
 * 右 3/5 是可滚动的关卡列表（复用 `StoryRow`，hover 浮层照常）。
 *
 * 只在组带横幅素材时启用（诺瓦异闻 / 主线各章）；无横幅的组走 `StorySetCard` 纵排卡。
 * 固定高度对瀑布流是白送的：`ResizeObserver` 量到的 `offsetHeight` 恒定，分列估高零抖动。
 */
function PosterListCard(props: {
  set: StorySet
  accent: string
  hoverById: Readonly<Record<string, MainlineNodeInfo>>
  'data-masonry-card'?: string
}) {
  const { set, accent } = props
  const numbered = /^\d+$/.test(set.key)
  // 主线组键是补零章号（`00`=第 1 章）→ 海报编号用 1 起的两位数；诺瓦组键 `stsp_07` → 编号直接用 `#07`
  const no = numbered ? String(Number(set.key) + 1).padStart(2, '0') : set.title
  const chapter = numbered ? set.title : ''
  const title = set.subtitle ?? set.title
  const first = set.items[0]
  const single = set.items.length === 1

  return (
    <Card
      data-masonry-card={props['data-masonry-card']}
      className={cn('flex overflow-hidden bg-ss-card transition-shadow hover:shadow-pop', POSTER_CARD_H)}
    >
      {/* 左 2/5：海报。渐变底兜住 contain 留白；有首篇才可点（链接进第一篇） */}
      <div className="relative w-2/5 shrink-0 bg-gradient-to-b from-ss-deep-2 to-ss-deep">
        {first !== undefined ? (
          <Link
            to={`/reader?story=${encodeURIComponent(first.id)}`}
            aria-label={`阅读 ${title}`}
            className="block size-full"
          >
            <StoryPoster
              no={no}
              chapter={chapter}
              title={title}
              imageUrl={enneadAssetUrl(set.banner ?? '')}
              fit="cover"
              className="size-full"
            />
          </Link>
        ) : (
          <StoryPoster
            no={no}
            chapter={chapter}
            title={title}
            imageUrl={enneadAssetUrl(set.banner ?? '')}
            fit="cover"
            className="size-full"
          />
        )}
      </div>

      {/* 右 3/5：组名条 + 可滚动关卡列表 */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative flex shrink-0 items-center gap-2 border-b border-ss-set-head-edge bg-ss-set-head py-2 pl-3.5 pr-2">
          <span
            className="absolute inset-y-0 left-0 w-[3px]"
            style={{ backgroundColor: accent }}
            aria-hidden
          />
          <span className="truncate text-[13px] font-bold text-ss-primary-deep" title={set.title}>
            {set.title}
          </span>
          {set.subtitle !== undefined && set.subtitle !== '' && (
            <span className="truncate text-[11px] text-ss-ink-soft" title={set.subtitle}>
              {set.subtitle}
            </span>
          )}
          <span className="ml-auto shrink-0 rounded-pill bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-ss-primary-deep ring-1 ring-ss-set-head-edge">
            {set.items.length} 篇
          </span>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-ss-row-line overflow-y-auto py-1">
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
      </div>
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
  const count = set.items.length
  // 只有一行时不必再在 hover 提示截断的内容，标题本身就是完整信息
  const single = count === 1

  // 结构语义走 shadcn 原语（Card/CardHeader/CardTitle/CardDescription/CardAction），
  // 皮肤全走全站令牌；行列表用 `divide-ss-row-line` 分隔——ui-spec §12.14
  // 「静态白底 + ss-row-line 分隔」在本文件初版就漏了，这里补上。
  return (
    <Card
      data-masonry-card={props['data-masonry-card']}
      className="overflow-hidden bg-ss-card transition-shadow hover:shadow-pop"
    >
      {/* 卡头：浅蓝灰底 + 左侧家族色竖条。竖条用内联 style：家族色来自数据/元数据，不是静态类名 */}
      <CardHeader className="relative border-b border-ss-set-head-edge bg-ss-set-head py-2.5 pl-4 pr-3">
        <span
          className="absolute inset-y-0 left-0 w-[3px]"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        <CardTitle className="truncate text-[15px] font-bold leading-snug text-ss-primary-deep" title={set.title}>
          {set.title}
        </CardTitle>
        {set.subtitle !== undefined && set.subtitle !== '' && (
          <CardDescription className="truncate text-[11px] leading-snug text-ss-ink-soft" title={set.subtitle}>
            {set.subtitle}
          </CardDescription>
        )}
        <CardAction className="mt-0.5 rounded-pill bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-ss-primary-deep ring-1 ring-ss-set-head-edge">
          {count} 篇
        </CardAction>
      </CardHeader>

      {/* 卡面横幅（诺瓦异闻选章图 / 主线章横幅）：有素材才出图，点击进该组第一篇 */}
      {set.banner !== undefined && set.items[0] !== undefined && (
        <Link
          to={`/reader?story=${encodeURIComponent(set.items[0].id)}`}
          aria-label={`阅读 ${set.title}`}
          className="block"
        >
          <AssetImage
            name={set.banner}
            alt={set.title}
            className="aspect-[21/9] w-full border-b border-ss-row-line object-cover"
          />
        </Link>
      )}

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
 * 线路图未收录的篇目（第零章等）没有编号，就用摘要或章名把浮层撑起来，不出图也不编内容。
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
        className="group/row flex items-baseline gap-2 px-3 py-1.5 text-[13px] text-ss-ink transition-colors hover:bg-ss-tint hover:text-ss-primary"
        {...triggerProps}
      >
        <span
          className="mt-[7px] size-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate">{item.name}</span>
        {item.lines !== undefined && item.lines > 0 && (
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ss-ink-faint">
            {item.lines} 句
          </span>
        )}
        <ChevronRight
          className="size-3 shrink-0 text-transparent transition-colors group-hover/row:text-ss-primary"
          aria-hidden
        />
      </Link>
      <StoryTooltip
        anchor={anchor}
        image={item.preview ?? props.groupBanner ?? node?.banner ?? null}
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
 * 分类概览（统计条）。同样不使用 `SectionBar` 的分节条造型，
 * 而是「深蓝实心胶囊 + 家族色小圆点」一行，与下方卡头的浅底形成对照，
 * 也不与主线的章名条混淆。
 *
 * 不显示英文代号（`MAIN STORY` / `CG ART` …）：中文分类名已经在切换条上写清了，
 * 再挂一个全大写英文标签只是装饰性噪音，中文介面里也没有它的读者。
 */
export function CollectionHeading({ groups }: { groups: CollectionGroups }) {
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
    </div>
  )
}
