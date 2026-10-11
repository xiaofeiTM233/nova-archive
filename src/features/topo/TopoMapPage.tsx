import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { TopoNode, TimePill } from '@/core/ui/primitives/topo-node'
import { StoryCard } from '@/core/ui/primitives/story-card'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useDragScroll } from './useDragScroll'
import type { MainlineChapter, MainlineNode } from '@/core/data/types'

const COL_W = 264
const ROW_H = 75
const CARD_W = 160
const CARD_H = 58
const PAD = 28
const TOP_H = 52 // 画布顶部时间胶囊区（竖排可容 2 个）

// __TP2__
export function TopoMapPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const navigate = useNavigate()
  const source = useDataSourceStore((s) => s.activeSource)
  const ready = status === 'ready' && source !== null
  const topoQ = useQuery({
    queryKey: ['mainline-topo', source?.id ?? 'none'],
    queryFn: () => source!.getMainlineTopo!(),
    enabled: ready && source?.getMainlineTopo !== undefined,
  })

  const chapters = topoQ.data?.chapters ?? []
  const [active, setActive] = useState(0)
  // 章节选择模式：海报卡（游戏选章）⇄ 胶囊 Tab（紧凑）
  const [pickMode, setPickMode] = useState<'poster' | 'tabs'>('poster')
  const posterRef = useRef<HTMLDivElement | null>(null)
  const posterDs = useDragScroll(posterRef)
  const activeIdx = Math.min(active, chapters.length - 1)
  const activeCh = activeIdx >= 0 ? chapters[activeIdx] : null
  const open = (id: string): void => {
    void navigate('/reader?story=' + encodeURIComponent(id))
  }

  return (
    <div className="space-y-4">
      <PageBanner title="主线剧情" />
      {chapters.length === 0 ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          {status !== 'ready' ? (
            <NeedSource error={error} status={status} />
          ) : (
            '数据包不含线路图数据（catalog/mainline-topo.json，需以 --data/--lang 重新构建）。'
          )}
        </GamePanel>
      ) : (
        activeCh !== null && (
          <>
            {/* 章节选择：卡片背景容器，海报卡（可拖动）⇄ 胶囊 Tab 双模式 */}
            <GamePanel className="p-4">
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-sm font-bold text-ss-ink-strong">选择章节</h3>
                <button
                  type="button"
                  onClick={() => setPickMode((m) => (m === 'poster' ? 'tabs' : 'poster'))}
                  className="ml-auto rounded-pill bg-ss-tint px-2.5 py-1 text-10px font-normal text-ss-primary transition-colors hover:bg-ss-primary hover:text-white"
                >
                  切换
                </button>
              </div>
              <div
                className={
                  'flex gap-3 overflow-x-auto px-2 py-2 -m-1 select-none ' +
                  (posterDs.dragging ? 'cursor-grabbing ' : 'cursor-grab ') +
                  (pickMode === 'poster' ? '' : ' hidden')
                }
                ref={posterRef}
                onPointerDown={posterDs.onPointerDown}
                onClickCapture={posterDs.onClickCapture}
              >
                {chapters.map((c, i) => (
                  <StoryCard
                    key={c.chapter}
                    no={posterNo(c)}
                    chapter={c.label}
                    title={c.name !== '' ? c.name : '—'}
                    subtitle={
                      c.nodes.length + ' 节点 · ' + c.nodes.filter((n) => n.storyId !== undefined).length + ' 已收录'
                    }
                    onClick={() => setActive(i)}
                    className={
                      'shrink-0 ' +
                      (i === activeIdx ? 'ring-2 ring-ss-cyan ring-offset-2 ring-offset-ss-deep' : 'opacity-90')
                    }
                  />
                ))}
              </div>
              {/* 胶囊模式：风格页同款 PillTabs */}
              <PillTabs
                className={pickMode === 'tabs' ? 'flex-wrap' : 'hidden'}
                items={chapters.map((c, i) => ({ value: String(i), label: c.label }))}
                value={String(activeIdx)}
                onChange={(v) => setActive(Number(v))}
              />
            </GamePanel>

            {/* 章内统计与编号快捷（白卡面板） */}
            <GamePanel className="p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-lg font-black text-ss-ink-strong">
                  {activeCh.label}
                  {activeCh.name !== '' && <span>《{activeCh.name}》</span>}
                </h2>
                {activeCh.era !== '' && <span className="text-xs text-ss-ink-faint">{activeCh.era}</span>}
                <span className="ml-auto text-xs text-ss-ink-faint">
                  {activeCh.nodes.length} 节点 · {activeCh.nodes.filter((n) => n.storyId !== undefined).length} 已收录 ·{' '}
                  {activeCh.nodes.filter((n) => n.kind === 'battle').length} 战斗
                </span>
              </div>
              <CodeJumpRow ch={activeCh} onOpen={open} />
            </GamePanel>

            {/* 线路：直接铺在页面渐变底上（风格页同款） */}
            <LineCanvas ch={activeCh} onOpen={open} />
          </>
        )
      )}
    </div>
  )
}

/** 海报大编号：第 1-6 章直映，特别篇=6.5，之后 07/08/09 */
function posterNo(c: MainlineChapter): string {
  if (c.chapter <= 6) return String(c.chapter).padStart(2, '0')
  if (c.chapter === 7) return '6.5'
  return String(c.chapter - 1).padStart(2, '0')
}

/** BE/终局小卡：叠在所属剧情卡正下方（海军蓝底 + 贴左「终局」徽标占满高） */
function BeCard(props: { b: MainlineNode; onOpen: (id: string) => void }) {
  const b = props.b
  const inner = (
    // 配色对齐 StoryCard 海报卡语言（深蓝令牌底 + 白字），不再用硬编码 hex
    <div className="flex h-10 w-full items-stretch overflow-hidden rounded-[7px] bg-ss-deep shadow-game ring-1 ring-white/15">
      <span className="flex shrink-0 items-center bg-ss-deep-2 px-1.5 text-[9px] font-normal text-white/90">
        {b.code}
      </span>
      <span className="flex min-w-0 flex-1 items-center px-2 text-xs font-bold text-white/95">
        <span className="truncate">{b.title}</span>
      </span>
    </div>
  )
  if (b.storyId !== undefined) {
    return (
      <button
        type="button"
        onClick={() => props.onOpen(b.storyId!)}
        className="block w-full cursor-pointer text-left transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ss-cyan"
        title={b.title}
      >
        {inner}
      </button>
    )
  }
  return (
    <div className="w-full cursor-default opacity-90" title={b.title + '（无剧本存档）'}>
      {inner}
    </div>
  )
}

function CodeJumpRow(props: { ch: MainlineChapter; onOpen: (id: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1">
      {props.ch.nodes
        .slice()
        .sort((a, b) => a.depth - b.depth || Math.abs(a.lane) - Math.abs(b.lane))
        .map((n) => (
          <button
            key={n.script}
            type="button"
            title={n.title}
            onClick={() => {
              if (n.storyId !== undefined) props.onOpen(n.storyId)
            }}
            className="min-w-8 rounded-pill bg-ss-primary-deep px-2.5 py-0.5 text-center text-xs font-medium text-white transition-colors hover:bg-ss-primary"
          >
            {n.code}
          </button>
        ))}
    </div>
  )
}

function LineCanvas(props: { ch: MainlineChapter; onOpen: (id: string) => void }) {
  const { ch } = props
  const nodes = ch.nodes
  const maxDepth = Math.max(0, ...nodes.map((n) => n.depth))
  const minLane = Math.min(0, ...nodes.map((n) => n.lane))
  const maxLane = Math.max(0, ...nodes.map((n) => n.lane))
  const width = PAD * 2 + (maxDepth + 1) * COL_W
  const height = TOP_H + PAD * 2 + (maxLane - minLane + 1) * ROW_H
  const pos = (n: MainlineNode): { x: number; y: number } => ({
    x: PAD + n.depth * COL_W,
    y: TOP_H + PAD + (n.lane - minLane) * ROW_H,
  })
  const byScript = useMemo(() => new Map(nodes.map((n) => [n.script, n])), [nodes])

  // 顶部时间胶囊：按列聚合、竖排去重（同列 08A/08B 各自时间上下排；相邻列不再横撞）
  const colPills = new Map<number, string[]>()
  const pushPill = (depth: number, t: string | undefined): void => {
    if (t === undefined) return
    const arr = colPills.get(depth) ?? []
    if (arr.includes(t) === false) colPills.set(depth, [...arr, t])
  }
  for (const n of nodes) {
    pushPill(n.depth, n.time)
    for (const b of n.be ?? []) pushPill(n.depth, b.time)
  }

  // 拖拽平移（共用 hook：window 级监听 + 拖过吞 click）
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const ds = useDragScroll(scrollRef)
  const [hover, setHover] = useState<{ n: MainlineNode; rect: DOMRect } | null>(null)

  return (
    <div
      ref={scrollRef}
      onPointerDown={ds.onPointerDown}
      onClickCapture={ds.onClickCapture}
      className={
        'overflow-x-auto rounded-game py-1 select-none ' + (ds.dragging ? 'cursor-grabbing ' : 'cursor-grab ')
      }
    >
      <div className="relative" style={{ width, height, minWidth: '100%' }}>
        {[...colPills.entries()].map(([d, times]) => (
          <div
            key={'t' + String(d)}
            className="absolute top-2 flex flex-col items-center gap-0.5"
            style={{
              left: PAD + d * COL_W + CARD_W / 2,
              transform: 'translateX(-50%)',
            }}
          >
            {times.map((t, k) => (
              <TimePill key={k} text={t} />
            ))}
          </div>
        ))}
        <svg className="absolute inset-0" width={width} height={height}>
          {(ch.edges ?? []).map((e, i) => {
            const a = byScript.get(e.from)
            const b = byScript.get(e.to)
            if (a === undefined || b === undefined) return null
            const pa = pos(a)
            const pb = pos(b)
            // 游戏样式：父卡右中 → 子卡左中，直接斜线（分叉/汇合自然呈 < > 形）；
            // 线端与卡边留出间隙（圆珠悬在间隙处，不贴卡）
            const GAP = 10
            const x1 = pa.x + CARD_W + GAP
            const y1 = pa.y + CARD_H / 2
            const x2 = pb.x - GAP
            const y2 = pb.y + CARD_H / 2
            return (
              <g key={i}>
                {/* 连线规格对齐 TopoLink 原语：2px 白线(70%) + 两端 8px 圆珠(80%) */}
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.7)" strokeWidth={2} />
                <circle cx={x1} cy={y1} r={4} fill="rgba(255,255,255,0.8)" />
                <circle cx={x2} cy={y2} r={4} fill="rgba(255,255,255,0.8)" />
              </g>
            )
          })}
        </svg>
        {nodes.map((n) => {
          const p = pos(n)
          const clickable = n.storyId !== undefined
          const card = <TopoNode code={n.code} title={n.title} variant={n.kind === 'battle' ? 'battle' : 'story'} />
          return (
            <div
              key={n.script}
              className="absolute"
              style={{ left: p.x, top: p.y, width: CARD_W }}
              onMouseEnter={(e) => setHover({ n, rect: e.currentTarget.getBoundingClientRect() })}
              onMouseLeave={() => setHover(null)}
            >
              {/* BE 白框：左右外扩到连接线间隙一半处（10px，盖住圆珠一半），上下外扩 4px、向下包住终局区；
                  垫在主卡后面，游戏内无描边，仅圆角半透明背景；主卡原样摆放不受白框影响 */}
              {n.be !== undefined && n.be.length > 0 && (
                <div className="absolute -inset-x-2.5 -inset-y-1 rounded-card bg-white/10" aria-hidden />
              )}
              {clickable ? (
                <button
                  type="button"
                  onClick={() => {
                    props.onOpen(n.storyId!)
                  }}
                  className="relative block w-full cursor-pointer text-left transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-ss-cyan"
                >
                  {card}
                </button>
              ) : (
                <div className="relative w-full cursor-default opacity-90 [filter:grayscale(0.4)]">{card}</div>
              )}
              {n.be?.map((b) => (
                <div
                  key={b.script}
                  className="relative mt-1"
                  onMouseEnter={(e) => setHover({ n: b, rect: e.currentTarget.getBoundingClientRect() })}
                  onMouseLeave={() => setHover(null)}
                >
                  <BeCard b={b} onOpen={props.onOpen} />
                </div>
              ))}
            </div>
          )
        })}
      </div>
      {hover !== null && <NodeTooltip n={hover.n} rect={hover.rect} />}
    </div>
  )
}

/** 节点详情浮层（Portal，固定定位不被滚动容器裁剪）：预览图(预留) + 编号/关卡名 + 时间 + 介绍 */
function NodeTooltip(props: { n: MainlineNode; rect: DOMRect }) {
  const { n, rect } = props
  const placeAbove = rect.top > 280
  const left = Math.min(Math.max(rect.left + rect.width / 2, 140), window.innerWidth - 140)
  const style: React.CSSProperties = placeAbove
    ? { left, bottom: window.innerHeight - rect.top + 10 }
    : { left, top: rect.bottom + 10 }
  return createPortal(
    <div
      role="tooltip"
      className="fixed z-50 w-64 -translate-x-1/2 rounded-card bg-ss-deep/95 p-3 text-white shadow-pop ring-1 ring-white/20 backdrop-blur-sm"
      style={style}
    >
      {n.image !== undefined && (
        <img src={n.image} alt="" className="mb-2 aspect-video w-full rounded-[6px] object-cover" />
      )}
      <div className="flex items-baseline gap-1.5">
        <span className="text-base font-black text-ss-cyan">{n.code}</span>
        <span className="min-w-0 truncate text-sm font-bold">{n.title}</span>
      </div>
      {n.time !== undefined && (
        <div className="mt-1.5">
          <TimePill text={n.time} />
        </div>
      )}
      {n.desc !== undefined && n.desc !== '' && (
        <p className="mt-1.5 text-xs leading-relaxed text-white/85">{n.desc}</p>
      )}
      {n.storyId === undefined && <p className="mt-1.5 text-10px text-white/50">（无剧本存档）</p>}
    </div>,
    document.body,
  )
}
