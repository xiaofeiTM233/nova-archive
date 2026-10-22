import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

import { cn } from '@/lib/cn'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'

import type { CollectionGroups, StorySet, StorySetItem } from './story-groups'
import { HoverPreview } from './HoverPreview'
import { useHoverAnchor } from './useHoverAnchor'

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
export function CollectionCards(props: { groups: CollectionGroups; className?: string }) {
  const { groups } = props
  if (groups.sets.length === 0) {
    return <p className="text-sm text-ss-ink-soft">该分类暂无篇目。</p>
  }
  return (
    /* 瀑布流分列（CSS multi-column）而不是 grid：
       grid 按行排、整行等高，一张 2 篇的卡和一张 29 篇的卡同一行会拉出大片空洞
       （第一章 vs 第二章就是这种情况）。分列后每张卡只占自己需要的高度，向下紧凑堆叠。
       `break-inside-avoid` 保证一张卡不被切开；`columns-*` 让列数随屏宽变化。 */
    <div className={cn('columns-1 gap-4 sm:columns-2 xl:columns-3', props.className)}>
      {groups.sets.map((set) => (
        <StorySetCard key={set.key} set={set} accent={groups.colorInk} className="mb-4 break-inside-avoid" />
      ))}
    </div>
  )
}

function StorySetCard(props: { set: StorySet; accent: string; className?: string }) {
  const { set, accent } = props
  const count = set.items.length
  // 只有一行时不必再在 hover 提示截断的内容，标题本身就是完整信息
  const single = count === 1

  return (
    <section
      className={cn(
        'overflow-hidden rounded-game border border-ss-card-border bg-ss-card shadow-game transition-shadow hover:shadow-pop',
        props.className,
      )}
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
          <StoryRow key={it.id} item={it} accent={accent} showTitle={single} />
        ))}
      </ul>
    </section>
  )
}

/**
 * 一行篇目。单独成组件是因为 hover 预览要用到 `useHoverAnchor`（hook 不能在 map 里调）。
 *
 * 预览图按篇目 id 推导（`preview-assets.ts`），只有已验证的三族有值：
 * CG 剧情 / 诺瓦异闻 / CG 立绘。其余篇目 hover 时只有背景色变化，不弹浮层。
 */
function StoryRow(props: { item: StorySetItem; accent: string; showTitle: boolean }) {
  const { item, accent, showTitle } = props
  const { anchor, triggerProps } = useHoverAnchor()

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
      <HoverPreview asset={item.preview ?? null} anchor={anchor} label={item.name} />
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
