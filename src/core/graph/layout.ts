/**
 * 分层 DAG 布局（纯函数）：col→x，row→y。
 * 边为右向三次贝塞尔；返回画布尺寸供 SVG viewBox 使用。
 */
import type { BranchGraph, GEdge, GNode } from '@/features/branch-graph/graph'

export interface PositionedNode extends Omit<GNode, 'col' | 'row'> {
  x: number
  y: number
  w: number
  h: number
}

export interface PositionedEdge extends Omit<GEdge, 'from' | 'to'> {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface LayoutOptions {
  w?: number
  h?: number
  gx?: number
  gy?: number
  pad?: number
}

export interface PositionedGraph {
  nodes: PositionedNode[]
  edges: PositionedEdge[]
  width: number
  height: number
}

export function layoutGraph(g: BranchGraph, opts: LayoutOptions = {}): PositionedGraph {
  const w = opts.w ?? 172
  const h = opts.h ?? 58
  const gx = opts.gx ?? 40
  const gy = opts.gy ?? 14
  const pad = opts.pad ?? 28

  const maxCol = Math.max(0, ...g.nodes.map((n) => n.col))
  const maxRow = Math.max(0, ...g.nodes.map((n) => n.row))
  const colW = new Map<number, number>()
  for (const n of g.nodes) colW.set(n.col, Math.max(colW.get(n.col) ?? 0, n.row + 1))

  const nodes: PositionedNode[] = g.nodes.map((n) => ({
    id: n.id,
    kind: n.kind,
    label: n.label,
    sub: n.sub,
    beatIdx: n.beatIdx,
    x: pad + n.col * (w + gx),
    y: pad + n.row * (h + gy),
    w,
    h,
  }))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const edges: PositionedEdge[] = g.edges.map((e, i) => {
    const a = byId.get(e.from)
    const b = byId.get(e.to)
    return {
      id: 'e' + i,
      kind: e.kind,
      x1: (a?.x ?? 0) + (a?.w ?? 0),
      y1: (a?.y ?? 0) + (a?.h ?? 0) / 2,
      x2: b?.x ?? 0,
      y2: (b?.y ?? 0) + (b?.h ?? 0) / 2,
    }
  })
  return {
    nodes,
    edges,
    width: pad * 2 + (maxCol + 1) * (w + gx) - gx,
    height: pad * 2 + (maxRow + 1) * (h + gy) - gy,
  }
}
