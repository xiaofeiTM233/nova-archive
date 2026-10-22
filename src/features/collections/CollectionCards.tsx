import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

import { cn } from '@/lib/cn'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'

import type { CollectionGroups, StorySet, StorySetItem } from './story-groups'
import type { MainlineNodeInfo } from '@/features/library/useLibrary'
import { HoverPreview } from './HoverPreview'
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

/** 三档断点 → 列数，与 `sm:` / `xl:` 对齐 */
const COL_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'sm:grid-cols-2 sm:gap-4',
  3: 'sm:grid-cols-2 xl:grid-cols-3',
}

/**
 * 行优先瀑布流。
 *
 * 不能用 CSS multi-column：`columns-*` 是**先填满一列**再排下一列，读起来是竖着走的
 * （1 2 3 4 / 5 6 7 …），用户明确要求「从上到下、从左到右」。想要行优先又不想回到
 * grid 的等高空洞，只能自己分列：测量每张卡的高度，按最短列落位（贪心 masonry），
 * 然后把卡片搬进对应列——**行优先是卡片 DOM 顺序的保证，短列落位是视觉紧凑的保证**。
 *
 * 测量细节：
 * - 列都在文档流里（`max-xl` 靠 grid 真分列，`xl` 靠 `absolute` 逐列绝对定位），
 *   所以一列的总高度能直接量；
 * - 列宽由父容器定，卡片用 `ResizeObserver` 量**最外层元素**（`offsetHeight`），
 *   不量内部节点，免得把 margin 漏掉 —— 列间空隙用列的 `space-y-*` 给；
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

  const renderCard = (set: StorySet): React.ReactElement => (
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
      <div
        className={cn(
          'grid gap-4',
          COL_CLASS[cols],
          // 三列：外层网格让位给逐列绝对定位（列高互不影响才是真 masonry），
          // 列宽/列左偏移都在列上算，三层断点各自只用一档尺寸
          cols === 3 && 'xl:block xl:gap-0',
        )}
      >
        {columns.map((bucket, i) => (
          <div
            key={i}
            className={cn(
              'flex flex-col gap-4',
              cols === 3 && COL3_POS[i],
            )}
          >
            {bucket.map(renderCard)}
          </div>
        ))}
      </div>
    </div>
  )
}

/** 三列模式下列的位置：等宽三列 + `gap-4`（1rem）`—`calc((100%-2rem)/3)`，第 2/3 列整体右移 */
const COL3_POS = [
  'xl:absolute xl:left-0 xl:top-0 xl:w-[calc((100%-2rem)/3)]',
  'xl:absolute xl:left-[calc((100%-2rem)/3+1rem)] xl:top-0 xl:w-[calc((100%-2rem)/3)]',
  'xl:absolute xl:left-[calc((100%-2rem)/3*2+2rem)] xl:top-0 xl:w-[calc((100%-2rem)/3)]',
]

/** 卡片之间的纵向间距（`gap-4` / `space-y-4`），分列估高用 */
const CARD_GAP = 16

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

  return (
    <section
      data-masonry-card={props['data-masonry-card']}
      className="overflow-hidden rounded-game border border-ss-card-border bg-ss-card shadow-game transition-shadow hover:shadow-pop"
    >
      {/* 卡头：浅蓝灰底 + 左侧家族色竖条。竖条用内联 style：家族色来自数据/元数据，不是静态类名 */}
      <div className="relative flex items-start gap-2.5 border-b border-ss-set-head-edge bg-ss-set-head py-2.5 pl-4 pr-3">
        <span
          className="absolute inset-y-0 left-0 w-[3px]"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-bold leading-snug text-ss-primary-deep" title={set.title}>
            {set.title}
          </h3>
          {set.subtitle !== undefined && set.subtitle !== '' && (
            <p className="mt-0.5 truncate text-[11px] leading-snug text-ss-ink-soft" title={set.subtitle}>
              {set.subtitle}
            </p>
          )}
        </div>
        <span className="mt-0.5 shrink-0 rounded-pill bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-ss-primary-deep ring-1 ring-ss-set-head-edge">
          {count} 篇
        </span>
      </div>

      <ul className="py-1">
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
    </section>
  )
}

/**
 * 一行篇目。单独成组件是因为 hover 预览要用到 `useHoverAnchor`（hook 不能在 map 里调）。
 *
 * 浮层内容三路合并：`preview`（按 id 推导的 CG / 异闻素材）+ 主线节点旁证（编号、简介、横幅、时间）
 * + 兜底（组横幅当预览图、篇目摘要 / 上级组名当简介）。
 * 主线没有按篇的素材，借该章横幅 `banner_avg_chapterX` 当预览图；
 * 线路图未收录的篇目（第零章等）没有编号，就用摘要或章名把浮层撑起来，不出图也不编内容。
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
      <HoverPreview
        asset={item.preview ?? props.groupBanner ?? node?.banner ?? null}
        anchor={anchor}
        code={node?.code}
        label={item.name}
        desc={node?.desc ?? item.summary ?? info.groupTitle}
        time={node?.time}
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
