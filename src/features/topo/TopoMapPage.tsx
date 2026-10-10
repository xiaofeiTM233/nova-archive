import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { TopoNode } from '@/core/ui/primitives/topo-node'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import type { MainlineChapter, MainlineNode } from '@/core/data/types'

/** 画布网格尺寸（卡片 = 游戏样式的 TopoNode） */
const COL_W = 204
const ROW_H = 92
const CARD_W = 160
const CARD_H = 58
const PAD = 28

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
        <GamePanel className="p-4">
          {activeCh !== null && (
            <>
              {/* 标题 + 统计（对齐 SA：第一章《没有记忆的生物》） */}
              <h2 className="text-xl font-black text-ss-ink-strong">
                {activeCh.label}
                {activeCh.name !== '' && <span>《{activeCh.name}》</span>}
              </h2>
              <p className="mt-1 text-xs text-ss-ink-faint">
                {activeCh.era !== '' && <span>{activeCh.era} · </span>}节点 {activeCh.nodes.length} · 已收录{' '}
                {activeCh.nodes.filter((n) => n.storyId !== undefined).length} · 战斗{' '}
                {activeCh.nodes.filter((n) => n.kind === 'battle').length}
              </p>

              {/* 章节 tabs */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {chapters.map((c, i) => (
                  <button
                    key={c.chapter}
                    type="button"
                    onClick={() => setActive(i)}
                    className={
                      'rounded-pill px-3 py-1 text-xs font-bold transition-colors ' +
                      (i === activeIdx
                        ? 'bg-ss-primary text-white shadow-game'
                        : 'bg-ss-tint text-ss-ink-soft hover:bg-ss-tint-deep')
                    }
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* 编号快捷行 */}
              <CodeJumpRow ch={activeCh} onOpen={open} />

              {/* 线路画布 */}
              <LineCanvas ch={activeCh} onOpen={open} />

              {/* 图例 */}
              <div className="mt-2 rounded-card bg-ss-tint px-3 py-2 text-10px leading-relaxed text-ss-ink-faint">
                图例：白卡 = 剧情节点（点击阅读）；左条为青蓝 + 剑标 = 战斗关卡；虚线描边 = 无剧本存档（暂不可点）；
                卡内灰色胶囊 = 剧情内时间。
              </div>
            </>
          )}
        </GamePanel>
      )}
    </div>
  )
}

/** 编号快捷行：01 02 … BT01 … 点击直达该话 */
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
            className="min-w-8 rounded-[4px] border border-ss-row-line bg-white px-1 py-0.5 text-center text-10px font-semibold text-ss-ink-soft transition-colors hover:border-ss-primary hover:text-ss-primary"
          >
            {n.code}
          </button>
        ))}
    </div>
  )
}

/** SA 式线路画布：浅色网格纸 + 白卡节点 + 水平连线；支持按住拖动平移 */
function LineCanvas(props: { ch: MainlineChapter; onOpen: (id: string) => void }) {
  const { ch } = props
  const nodes = ch.nodes
  const maxDepth = Math.max(0, ...nodes.map((n) => n.depth))
  const minLane = Math.min(0, ...nodes.map((n) => n.lane))
  const maxLane = Math.max(0, ...nodes.map((n) => n.lane))
  const width = PAD * 2 + (maxDepth + 1) * COL_W
  const height = PAD * 2 + (maxLane - minLane + 1) * ROW_H

  const pos = (n: MainlineNode): { x: number; y: number } => ({
    x: PAD + n.depth * COL_W,
    y: PAD + (n.lane - minLane) * ROW_H,
  })
  const byScript = useMemo(() => new Map(nodes.map((n) => [n.script, n])), [nodes])

  // 每列顶部时间胶囊（游戏样式）：取该列最接近主线(lane 0)节点的时间
  const colTime = new Map<number, string>()
  for (const n of [...nodes].sort((a, b) => Math.abs(a.lane) - Math.abs(b.lane))) {
    if (n.time === undefined) continue
    if (!colTime.has(n.depth)) colTime.set(n.depth, n.time)
  }

  // 拖拽平移：按住左键拖动背景即滚动；位移超过阈值则吞掉节点 click
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <div
      ref={scrollRef}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        const el = scrollRef.current
        if (el === null) return
        dragRef.current = { startX: e.clientX, scrollLeft: el.scrollLeft, moved: false }
        setDragging(true)
        el.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = dragRef.current
        const el = scrollRef.current
        if (d === null || el === null) return
        const dx = e.clientX - d.startX
        if (Math.abs(dx) > 5) d.moved = true
        el.scrollLeft = d.scrollLeft - dx
      }}
      onPointerUp={() => {
        dragRef.current = null
        setDragging(false)
      }}
      onPointerCancel={() => {
        dragRef.current = null
        setDragging(false)
      }}
      onClickCapture={(e) => {
        if (dragRef.current?.moved === true) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
      className={
        'mt-3 overflow-x-auto rounded-game border border-ss-card-border select-none ' +
        (dragging ? 'cursor-grabbing ' : 'cursor-grab ')
      }
      style={{
        background:
          'linear-gradient(to right, rgba(11,14,26,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(11,14,26,0.05) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        backgroundColor: '#f7f8fb',
      }}
    >
      <div className="relative" style={{ width, height, minWidth: '100%' }}>
        {/* 连线层（游戏样式：细线 + 两端圆珠） */}
        <svg className="absolute inset-0" width={width} height={height}>
          {(ch.edges ?? []).map((e, i) => {
            const a = byScript.get(e.from)
            const b = byScript.get(e.to)
            if (a === undefined || b === undefined) return null
            const pa = pos(a)
            const pb = pos(b)
            const x1 = pa.x + CARD_W
            const y1 = pa.y + CARD_H / 2
            const x2 = pb.x
            const y2 = pb.y + CARD_H / 2
            const dot = (cx: number, cy: number) => (
              <circle key={'d' + String(i) + String(cx) + String(cy)} cx={cx} cy={cy} r={3.5} fill="#8aa8d8" />
            )
            if (Math.abs(y1 - y2) < 2) {
              return (
                <g key={i}>
                  <line x1={x1 + 5} y1={y1} x2={x2 - 5} y2={y2} stroke="#8aa8d8" strokeWidth={2} />
                  {dot(x1 + 5, y1)}
                  {dot(x2 - 5, y2)}
                </g>
              )
            }
            const mx = (x1 + x2) / 2
            return (
              <g key={i}>
                <path
                  d={`M ${x1 + 5} ${y1} H ${mx} V ${y2} H ${x2 - 5}`}
                  fill="none"
                  stroke="#8aa8d8"
                  strokeWidth={2}
                />
                {dot(x1 + 5, y1)}
                {dot(x2 - 5, y2)}
              </g>
            )
          })}
        </svg>
        {/* 顶部时间胶囊（每列一个，游戏样式） */}
        {[...colTime.entries()].map(([d, t]) => (
          <div
            key={'t' + String(d)}
            className="absolute flex justify-center"
            style={{ left: PAD + d * COL_W, top: 4, width: CARD_W }}
          >
            <span className="rounded-pill bg-ss-deep/45 px-2.5 py-0.5 text-10px font-medium text-white/95 shadow-game">
              {t}
            </span>
          </div>
        ))}
        {/* 节点层（游戏样式卡片：剧情=白卡蓝图标，战斗=青渐变剑标） */}
        {nodes.map((n) => {
          const p = pos(n)
          const clickable = n.storyId !== undefined
          const card = (
            <TopoNode code={n.code} title={n.title} variant={n.kind === 'battle' ? 'battle' : 'story'} />
          )
          return (
            <div
              key={n.script}
              className="absolute"
              style={{ left: p.x, top: p.y, width: CARD_W }}
              title={n.storyId === undefined ? n.title + '（无剧本存档）' : n.title}
            >
              {clickable ? (
                <button
                  type="button"
                  onClick={() => {
                    props.onOpen(n.storyId!)
                  }}
                  className="block cursor-pointer text-left transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-ss-cyan"
                >
                  {card}
                </button>
              ) : (
                <div className="cursor-default opacity-90 [filter:grayscale(0.4)]">{card}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
