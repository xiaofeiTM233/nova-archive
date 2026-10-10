import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { TopoNode } from '@/core/ui/primitives/topo-node'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import type { MainlineChapter, MainlineNode } from '@/core/data/types'

/** 网格尺寸（对齐游戏选章线路） */
const COL_W = 212
const ROW_H = 96
const CARD_W = 176
const CARD_H = 58
const TOP_H = 44 // 顶部时间胶囊行（每列一个）
const PAD = 20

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

  if (status !== 'ready') return <NeedSource error={error} status={status} />
  if (topoQ.isLoading) {
    return (
      <div className="space-y-4">
        <PageBanner title="线路图" />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">加载中…</GamePanel>
      </div>
    )
  }
  const chapters = topoQ.data?.chapters ?? []
  if (chapters.length === 0) {
    return (
      <div className="space-y-4">
        <PageBanner title="线路图" />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          数据包不含线路图数据（catalog/mainline-topo.json，需以 --data/--lang 重新构建）。
        </GamePanel>
      </div>
    )
  }

  const open = (id: string): void => {
    void navigate('/reader?story=' + encodeURIComponent(id))
  }

  return (
    <div className="space-y-4">
      <PageBanner title="线路图" />
      <p className="text-xs text-white/70">主线剧情 · 一章一条时间线 · 分叉按车道展开 · 点击节点进入阅读</p>
      {chapters.map((ch) => (
        <ChapterLine key={ch.chapter} ch={ch} onOpen={open} />
      ))}
    </div>
  )
}

function ChapterLine(props: { ch: MainlineChapter; onOpen: (id: string) => void }) {
  const { ch } = props
  // 防御：旧形状数据（缺 depth/lane/edges）按顺序兜底，避免 NaN/undefined 崩溃
  const nodes = ch.nodes.map((n, i) => ({
    ...n,
    depth: Number.isFinite(n.depth) ? n.depth : i,
    lane: Number.isFinite(n.lane) ? n.lane : 0,
  }))
  const edges = Array.isArray(ch.edges) ? ch.edges : []
  const maxDepth = Math.max(0, ...nodes.map((n) => n.depth))
  const minLane = Math.min(0, ...nodes.map((n) => n.lane))
  const maxLane = Math.max(0, ...nodes.map((n) => n.lane))
  const width = PAD * 2 + (maxDepth + 1) * COL_W
  const height = TOP_H + PAD * 2 + (maxLane - minLane + 1) * ROW_H

  const pos = (n: MainlineNode): { x: number; y: number } => ({
    x: PAD + n.depth * COL_W,
    y: TOP_H + PAD + (n.lane - minLane) * ROW_H,
  })
  const byScript = new Map(nodes.map((n) => [n.script, n]))

  // 每列顶部时间胶囊：取该列节点的的时间（主线 lane0 优先，否则首个有时间的）
  const colTime = new Map<number, string>()
  for (const n of [...nodes].sort((a, b) => Math.abs(a.lane) - Math.abs(b.lane))) {
    if (n.time === undefined) continue
    if (!colTime.has(n.depth)) colTime.set(n.depth, n.time)
  }

  return (
    <GamePanel key={ch.chapter} className="p-4">
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <h2 className="text-base font-bold text-ss-primary-ink">{ch.label}</h2>
        {ch.name !== '' && <span className="text-sm font-semibold text-ss-ink-strong">{ch.name}</span>}
        {ch.era !== '' && <span className="text-xs text-ss-ink-faint">{ch.era}</span>}
        <span className="ml-auto text-xs text-ss-ink-faint">{ch.nodes.length} 节点</span>
      </div>
      <div className="overflow-x-auto pb-2">
        <div className="relative" style={{ width, height }}>
          {/* 连线层 */}
          <svg className="absolute inset-0" width={width} height={height}>
            {edges.map((e, i) => {
              const a = byScript.get(e.from)
              const b = byScript.get(e.to)
              if (a === undefined || b === undefined) return null
              const pa = pos(a)
              const pb = pos(b)
              const x1 = pa.x + CARD_W
              const y1 = pa.y + CARD_H / 2
              const x2 = pb.x
              const y2 = pb.y + CARD_H / 2
              const mx = (x1 + x2) / 2
              return (
                <path
                  key={i}
                  d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth={2}
                />
              )
            })}
          </svg>
          {/* 顶部时间胶囊（每列一个） */}
          {[...colTime.entries()].map(([d, t]) => (
            <div
              key={d}
              className="absolute"
              style={{ left: PAD + d * COL_W, top: 6, width: CARD_W }}
            >
              <span className="block rounded-pill bg-white/20 px-2 py-0.5 text-center text-10px text-white/95">
                {t}
              </span>
            </div>
          ))}
          {/* 节点层 */}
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
                    onClick={() => props.onOpen(n.storyId!)}
                    className="block cursor-pointer text-left transition-transform hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-ss-cyan"
                  >
                    {card}
                  </button>
                ) : (
                  <div className="cursor-default">{card}</div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </GamePanel>
  )
}
