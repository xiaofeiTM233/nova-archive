import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import type { MainlineChapter, MainlineNode } from '@/core/data/types'

/** SA 式画布网格尺寸 */
const COL_W = 232
const ROW_H = 104
const CARD_W = 196
const CARD_H = 76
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

/** SA 式线路画布：浅色网格纸 + 白卡节点 + 水平连线 */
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

  return (
    <div
      className="mt-3 overflow-x-auto rounded-game border border-ss-card-border"
      style={{
        background:
          'linear-gradient(to right, rgba(11,14,26,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(11,14,26,0.05) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        backgroundColor: '#f7f8fb',
      }}
    >
      <div className="relative" style={{ width, height, minWidth: '100%' }}>
        {/* 连线层 */}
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
            if (Math.abs(y1 - y2) < 2) {
              return <line key={i} x1={x1 + 4} y1={y1} x2={x2 - 4} y2={y2} stroke="#9db4d6" strokeWidth={2} />
            }
            const mx = (x1 + x2) / 2
            return (
              <path
                key={i}
                d={`M ${x1 + 4} ${y1} H ${mx} V ${y2} H ${x2 - 4}`}
                fill="none"
                stroke="#9db4d6"
                strokeWidth={2}
              />
            )
          })}
        </svg>
        {/* 节点层 */}
        {nodes.map((n) => {
          const p = pos(n)
          const clickable = n.storyId !== undefined
          const accent = n.kind === 'battle' ? 'bg-ss-cyan-deep' : 'bg-ss-primary'
          return (
            <div
              key={n.script}
              className="absolute"
              style={{ left: p.x, top: p.y, width: CARD_W }}
              title={n.storyId === undefined ? n.title + '（无剧本存档）' : n.title}
            >
              <button
                type="button"
                disabled={!clickable}
                onClick={() => {
                  if (n.storyId !== undefined) props.onOpen(n.storyId)
                }}
                className={
                  'relative block w-full overflow-hidden rounded-card bg-white text-left shadow-game transition-transform ' +
                  (clickable ? 'cursor-pointer hover:scale-[1.03] ' : 'cursor-default ') +
                  (clickable ? '' : 'border-2 border-dashed border-ss-card-border opacity-80 ')
                }
              >
                <span className={'absolute inset-y-0 left-0 w-1.5 ' + accent} aria-hidden />
                <div className="px-3 py-2 pl-4">
                  <div className="flex items-center gap-1.5">
                    <span className="text-10px font-bold text-ss-ink-faint">{n.code}</span>
                    {n.kind === 'battle' && <span className="text-10px">⚔</span>}
                    {n.kind === 'memory' && <span className="text-10px">◎</span>}
                  </div>
                  <p className="truncate text-sm font-bold leading-tight text-ss-ink-strong">{n.title}</p>
                  <div className="mt-1 flex items-center justify-end gap-1.5">
                    {n.time !== undefined && (
                      <span className="rounded-pill bg-ss-tint-deep px-1.5 py-0.5 text-10px text-ss-ink-soft">
                        {n.time}
                      </span>
                    )}
                    <span className="rounded-[3px] border border-ss-row-line bg-ss-tint px-1 text-10px text-ss-ink-faint">
                      {n.kind === 'battle' ? '战斗' : n.kind === 'memory' ? '追忆' : '剧情'}
                    </span>
                  </div>
                </div>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
