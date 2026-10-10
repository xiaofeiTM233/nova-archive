import { useMemo, useState } from 'react'

import { layoutGraph } from '@/core/graph/layout'
import type { BranchGraph, GKind } from './graph'

const KIND_CLASS: Record<GKind, string> = {
  start: 'bg-white/15 text-white/90 border border-white/30',
  end: 'bg-white/15 text-white/90 border border-white/30',
  talk: 'bg-white text-ss-ink shadow-game',
  scene: 'bg-ss-tint text-ss-ink-soft border border-ss-card-border',
  wave: 'bg-ss-tint-deep text-white/85',
  choice: 'bg-gradient-to-r from-ss-primary to-ss-primary-deep text-white shadow-pop',
  branch: 'bg-ss-deep text-white border border-white/25',
  merge: 'bg-ss-tint-deep text-white/90',
}

export function GraphView(props: {
  graph: BranchGraph
  onNodeClick: (beatIdx: number) => void
}) {
  const [zoom, setZoom] = useState(1)
  const layout = useMemo(() => layoutGraph(props.graph), [props.graph])

  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5">
        <span className="text-xs text-ss-ink-faint">缩放</span>
        {[0.6, 0.8, 1, 1.3].map((z) => (
          <button
            key={z}
            type="button"
            onClick={() => setZoom(z)}
            className={
              'rounded-pill px-2 py-0.5 text-10px font-bold transition-colors ' +
              (zoom === z ? 'bg-ss-primary text-white' : 'bg-ss-tint text-ss-ink-soft hover:bg-ss-tint-deep')
            }
          >
            ×{z}
          </button>
        ))}
        <span className="ml-auto text-xs text-ss-ink-faint">点击节点跳转到对应句</span>
      </div>
      <div className="overflow-auto rounded-game bg-gradient-to-br from-ss-primary-deep to-ss-deep p-1 shadow-game">
        <div style={{ width: layout.width * zoom, height: layout.height * zoom }}>
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={'0 0 ' + layout.width + ' ' + layout.height}
            style={{ transform: 'scale(' + zoom + ')', transformOrigin: 'top left' }}
          >
            {layout.edges.map((e) => {
              const mx = (e.x1 + e.x2) / 2
              const d = `M ${e.x1} ${e.y1} C ${mx} ${e.y1}, ${mx} ${e.y2}, ${e.x2} ${e.y2}`
              return (
                <path
                  key={e.id}
                  d={d}
                  fill="none"
                  stroke={e.kind === 'fork' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.45)'}
                  strokeWidth={e.kind === 'fork' ? 2 : 1.5}
                />
              )
            })}
            {layout.nodes.map((n) => (
              <foreignObject key={n.id} x={n.x} y={n.y} width={n.w} height={n.h}>
                <button
                  type="button"
                  onClick={() => props.onNodeClick(n.beatIdx)}
                  className={
                    'flex h-full w-full cursor-pointer flex-col justify-center rounded-lg px-3 py-1.5 text-left transition-transform hover:scale-[1.04] ' +
                    (KIND_CLASS[n.kind] ?? KIND_CLASS.talk)
                  }
                >
                  <span className="truncate text-xs font-bold leading-tight">{n.label}</span>
                  {n.sub !== undefined && (
                    <span className="truncate text-10px leading-tight opacity-75">{n.sub}</span>
                  )}
                </button>
              </foreignObject>
            ))}
          </svg>
        </div>
      </div>
    </div>
  )
}
