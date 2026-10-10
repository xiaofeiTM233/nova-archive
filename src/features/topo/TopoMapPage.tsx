import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { TopoNode } from '@/core/ui/primitives/topo-node'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import type { MainlineChapter, MainlineNode } from '@/core/data/types'

const COL_W = 264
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
        <section className="overflow-hidden rounded-game border border-white/15 bg-ss-deep/70 shadow-pop">
          <div className="p-4">
            {activeCh !== null && (
              <>
                <h2 className="text-xl font-black tracking-wide text-white drop-shadow">
                  {activeCh.label}
                  {activeCh.name !== '' && <span> · {activeCh.name}</span>}
                </h2>
                <p className="mt-1 text-xs text-white/60">
                  {activeCh.era !== '' && <span>{activeCh.era} · </span>}
                  {activeCh.nodes.length} 节点 · {activeCh.nodes.filter((n) => n.storyId !== undefined).length} 已收录 ·{' '}
                  {activeCh.nodes.filter((n) => n.kind === 'battle').length} 战斗
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {chapters.map((c, i) => (
                    <button
                      key={c.chapter}
                      type="button"
                      onClick={() => setActive(i)}
                      className={
                        'rounded-pill px-3 py-1 text-xs font-bold transition-colors ' +
                        (i === activeIdx
                          ? 'bg-white text-ss-primary shadow-game'
                          : 'bg-white/10 text-white/80 hover:bg-white/25 hover:text-white')
                      }
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <CodeJumpRow ch={activeCh} onOpen={open} />
                <LineCanvas ch={activeCh} onOpen={open} />
                <div className="mt-2 rounded-card bg-white/5 px-3 py-2 text-10px leading-relaxed text-white/50">
                  图例：白卡 = 剧情节点（点击阅读）；青渐变卡 + 剑标 = 战斗关卡；半透明灰卡 = 无剧本存档（暂不可点）；
                  顶部深色胶囊 = 该节点的剧情内时间。
                </div>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

/** BE/终局小卡：叠在所属剧情卡正下方（海军蓝底 + 贴左「终局」徽标占满高） */
function BeCard(props: { b: MainlineNode; onOpen: (id: string) => void }) {
  const b = props.b
  const inner = (
    <div className="flex h-10 w-full items-stretch overflow-hidden rounded-[7px] bg-[#44547d] shadow-game ring-1 ring-white/10">
      <span className="flex shrink-0 items-center bg-[#364467] px-1.5 text-10px font-bold text-white/95">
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
            className="min-w-8 rounded-[4px] bg-white/10 px-1 py-0.5 text-center text-10px font-semibold text-white/75 transition-colors hover:bg-white/25 hover:text-white"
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
  const height = PAD * 2 + (maxLane - minLane + 1) * ROW_H
  const pos = (n: MainlineNode): { x: number; y: number } => ({
    x: PAD + n.depth * COL_W,
    y: PAD + (n.lane - minLane) * ROW_H,
  })
  const byScript = useMemo(() => new Map(nodes.map((n) => [n.script, n])), [nodes])
  const inDegree = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of ch.edges ?? []) m.set(e.to, (m.get(e.to) ?? 0) + 1)
    return m
  }, [ch.edges])
  const outDegree = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of ch.edges ?? []) m.set(e.from, (m.get(e.from) ?? 0) + 1)
    return m
  }, [ch.edges])

  // 顶部时间胶囊：按节点铺（同列多个则并排；BE 的胶囊跟其父同列）
  const colPills = new Map<number, string[]>()
  const pushPill = (depth: number, t: string | undefined): void => {
    if (t === undefined) return
    colPills.set(depth, [...(colPills.get(depth) ?? []), t])
  }
  for (const n of nodes) {
    pushPill(n.depth, n.time)
    for (const b of n.be ?? []) pushPill(n.depth, b.time)
  }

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
        'mt-3 overflow-x-auto rounded-game border border-white/15 shadow-inset-game select-none ' +
        (dragging ? 'cursor-grabbing ' : 'cursor-grab ')
      }
      style={{
        background:
          'radial-gradient(ellipse 18px 12px at 12% 20%, rgba(255,255,255,0.14), transparent 60%),' +
          'radial-gradient(ellipse 14px 10px at 78% 32%, rgba(255,255,255,0.12), transparent 60%),' +
          'radial-gradient(ellipse 20px 14px at 45% 74%, rgba(255,255,255,0.10), transparent 60%),' +
          'radial-gradient(ellipse 12px 9px at 90% 82%, rgba(255,255,255,0.12), transparent 60%),' +
          'linear-gradient(135deg, #16233f 0%, #0b0e1a 55%, #101a30 100%)',
      }}
    >
      <div className="relative" style={{ width, height, minWidth: '100%' }}>
        {[...colPills.entries()].map(([d, times]) => (
          <div
            key={'t' + String(d)}
            className="absolute top-4 flex items-center gap-1"
            style={{
              left: PAD + d * COL_W + CARD_W / 2,
              transform: 'translateX(-50%)',
            }}
          >
            {times.map((t, k) => (
              <span
                key={k}
                className="whitespace-nowrap rounded-pill bg-ss-deep/60 px-2 py-0.5 text-10px font-medium text-white/95 ring-1 ring-white/15"
                style={{ flex: 'none' }}
              >
                {t}
              </span>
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
            const x1 = pa.x + CARD_W
            const y1 = pa.y + CARD_H / 2
            const x2 = pb.x
            const y2 = pb.y + CARD_H / 2
            const inDeg = inDegree.get(e.to) ?? 0
            const outDeg = outDegree.get(e.from) ?? 0
            // 分叉：父 → 间隙中点结点 → 张开到各子卡（> 形）
            // 汇合：各父 → 子卡左侧结点 → 短横线进入（> 形）
            const fork = outDeg > 1
            const merge = inDeg > 1
            const junctionX = fork ? x1 + (x2 - x1) * 0.45 : merge ? x2 - 14 : x2 - 2
            const junctionY = fork ? y1 : y2
            return (
              <g key={i}>
                <line
                  x1={x1 + 2}
                  y1={y1}
                  x2={junctionX}
                  y2={junctionY}
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth={1.5}
                />
                {fork && junctionX !== x2 - 2 && (
                  <line
                    x1={junctionX}
                    y1={junctionY}
                    x2={x2 - 2}
                    y2={y2}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth={1.5}
                  />
                )}
                {merge && (
                  <line
                    x1={junctionX}
                    y1={junctionY}
                    x2={x2}
                    y2={y2}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth={1.5}
                  />
                )}
                <circle cx={x1 + 2} cy={y1} r={2.5} fill="rgba(255,255,255,0.85)" />
              </g>
            )
          })}
        </svg>
        {nodes.map((n) => {
          const p = pos(n)
          const clickable = n.storyId !== undefined
          const hasBe = (n.be?.length ?? 0) > 0
          const card = <TopoNode code={n.code} title={n.title} variant={n.kind === 'battle' ? 'battle' : 'story'} />
          return (
            <div
              key={n.script}
              className="absolute"
              style={{ left: p.x, top: p.y, width: CARD_W }}
              title={n.storyId === undefined ? n.title + '（无剧本存档）' : n.title}
            >
              <div
                className={
                  hasBe
                    ? 'space-y-1 rounded-[10px] border border-white/55 bg-white/15 p-1 shadow-game'
                    : ''
                }
              >
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => {
                      props.onOpen(n.storyId!)
                    }}
                    className="block w-full cursor-pointer text-left transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-ss-cyan"
                  >
                    {card}
                  </button>
                ) : (
                  <div className="w-full cursor-default opacity-90 [filter:grayscale(0.4)]">{card}</div>
                )}
                {/* BE/终局：叠在所属剧情卡正下方的小卡（同框，不占车道、不汇合） */}
                {n.be?.map((b) => (
                  <BeCard key={b.script} b={b} onOpen={props.onOpen} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
