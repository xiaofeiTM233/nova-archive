/**
 * Beat[] → 分支 DAG（Phase 3 分支拓扑的数据侧）。
 * 结构节点：start / wave / scene / choice / branch(分支开口) / merge / end；
 * 连续的 talk/bubble 按「同上下文」分组为一个内容节点（显示首句 + 句数）。
 * 嵌套分支用上下文栈处理；merge 一次性闭合全部栈（与 beats 语义一致）。
 */
import type { Beat } from '@/core/passes/beats'

export type GKind = 'start' | 'talk' | 'scene' | 'wave' | 'choice' | 'branch' | 'merge' | 'end'

export interface GNode {
  id: string
  kind: GKind
  label: string
  sub?: string
  /** 对应 beat 下标（点击跳转 /reader?at=） */
  beatIdx: number
  col: number
  row: number
}

export interface GEdge {
  from: string
  to: string
  kind: 'flow' | 'fork'
}

export interface BranchGraph {
  nodes: GNode[]
  edges: GEdge[]
}

interface Lane {
  openId: string
  lastId: string
  col: number
}

interface Ctx {
  choiceId: string
  choiceCol: number
  lanes: Lane[]
  active: number
  /** 当前链尾（分支内部推进用） */
  lastId: string | null
}

function trunc(s: string, n: number): string {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n) + '…' : t
}

const CHOICE_KIND_LABEL: Record<string, string> = {
  major: '重大抉择',
  personality: '性格抉择',
  generic: '选项',
  phone: '短信选项',
}

export function buildBranchGraph(beats: Beat[]): BranchGraph {
  const nodes: GNode[] = []
  const edges: GEdge[] = []
  const rowOf = new Map<number, number>()
  const nextRow = (col: number): number => {
    const r = rowOf.get(col) ?? 0
    rowOf.set(col, r + 1)
    return r
  }
  const add = (n: Omit<GNode, 'row'>): GNode => {
    const node = { ...n, row: nextRow(n.col) }
    nodes.push(node)
    return node
  }
  const link = (from: string, to: string, kind: GEdge['kind'] = 'flow'): void => {
    edges.push({ from, to, kind })
  }

  const start = add({ id: 'n0', kind: 'start', label: '开始', beatIdx: 0, col: 0 })
  // 主线链尾
  let mainLastId = start.id
  let mainCol = 1
  // talk 分组缓冲（同上下文连续 talk/bubble 合并为一个节点）
  let buf: { texts: string[]; speaker: string; beatIdx: number } | null = null
  const ctxStack: Ctx[] = []

  const flush = (): void => {
    if (buf === null) return
    const inCtx = ctxStack.length > 0
    const ctx = inCtx ? ctxStack[ctxStack.length - 1] : undefined
    const lane = ctx !== undefined && ctx.active >= 0 ? ctx.lanes[ctx.active] : undefined
    const label = trunc(buf.texts[0], 16) + (buf.texts.length > 1 ? ` 等 ${buf.texts.length} 句` : '')
    const col = lane !== undefined ? lane.col + 1 : mainCol
    const node = add({
      id: 't' + buf.beatIdx,
      kind: 'talk',
      label,
      sub: buf.speaker !== '' ? buf.speaker : undefined,
      beatIdx: buf.beatIdx,
      col,
    })
    link(lane !== undefined ? lane.lastId : mainLastId, node.id)
    if (lane !== undefined) lane.lastId = node.id
    else {
      mainLastId = node.id
      mainCol = col + 1
    }
    buf = null
  }

  for (let i = 0; i < beats.length; i++) {
    const b = beats[i]
    if (b.k === 'talk' || b.k === 'bubble') {
      if (b.k === 'talk' && b.sticker) {
        // 表情作为独立小节点（不与文本合并）
        flush()
        const ctx = ctxStack.length > 0 ? ctxStack[ctxStack.length - 1] : undefined
        const lane = ctx !== undefined && ctx.active >= 0 ? ctx.lanes[ctx.active] : undefined
        const col = lane !== undefined ? lane.col + 1 : mainCol
        const node = add({ id: 't' + i, kind: 'talk', label: '［表情］', beatIdx: i, col })
        link(lane !== undefined ? lane.lastId : mainLastId, node.id)
        if (lane !== undefined) lane.lastId = node.id
        else {
          mainLastId = node.id
          mainCol = col + 1
        }
        continue
      }
      if (buf === null) buf = { texts: [], speaker: b.speaker, beatIdx: i }
      buf.texts.push(b.text)
      continue
    }
    flush()

    if (b.k === 'wave') {
      const node = add({ id: 'w' + i, kind: 'wave', label: '话题 ' + b.no, beatIdx: i, col: mainCol })
      link(mainLastId, node.id)
      mainLastId = node.id
      mainCol++
      continue
    }
    if (b.k === 'scene') {
      const place = [b.time, b.date, b.place].filter(Boolean).join(' · ')
      const node = add({ id: 's' + i, kind: 'scene', label: trunc(place, 18) || '场景', beatIdx: i, col: mainCol })
      link(mainLastId, node.id)
      mainLastId = node.id
      mainCol++
      continue
    }
    if (b.k === 'choice') {
      const node = add({
        id: 'c' + i,
        kind: 'choice',
        label: trunc(b.prompt, 12) !== '' ? trunc(b.prompt, 12) : (CHOICE_KIND_LABEL[b.kind] ?? '选项'),
        sub: b.kind === 'generic' ? undefined : (CHOICE_KIND_LABEL[b.kind] ?? undefined),
        beatIdx: i,
        col: mainCol,
      })
      link(mainLastId, node.id)
      mainLastId = node.id
      mainCol++
      if (b.kind !== 'phone' && b.options.length > 1) {
        // 进入分支上下文（phone 选项在 beats 中不产生 branch_open，直接顺延）
        ctxStack.push({ choiceId: node.id, choiceCol: mainCol - 1, lanes: [], active: -1, lastId: null })
      }
      continue
    }
    if (b.k === 'branch_open') {
      const ctx = ctxStack[ctxStack.length - 1]
      if (ctx === undefined) continue
      const node = add({ id: 'b' + i, kind: 'branch', label: trunc(b.option, 12) || '分支', beatIdx: i, col: ctx.choiceCol + 1 })
      link(ctx.choiceId, node.id, 'fork')
      ctx.lanes.push({ openId: node.id, lastId: node.id, col: ctx.choiceCol + 1 })
      ctx.active = ctx.lanes.length - 1
      continue
    }
    if (b.k === 'merge') {
      // 闭合全部上下文：每条 lane → merge；空 lane 由 choice 直连
      if (ctxStack.length === 0) continue
      let maxCol = 0
      for (const ctx of ctxStack) {
        for (const ln of ctx.lanes) maxCol = Math.max(maxCol, ln.col + 1)
      }
      const mergeCol = Math.max(maxCol + 1, mainCol)
      const merge = add({ id: 'm' + i, kind: 'merge', label: '合流', beatIdx: i, col: mergeCol })
      for (const ctx of ctxStack) {
        if (ctx.lanes.length === 0) link(ctx.choiceId, merge.id)
        for (const ln of ctx.lanes) link(ln.lastId, merge.id)
      }
      ctxStack.length = 0
      mainLastId = merge.id
      mainCol = mergeCol + 1
      continue
    }
  }
  flush()
  // merge 未闭合（数据异常）时兜底直连
  for (const ctx of ctxStack) {
    if (ctx.lanes.length === 0) link(ctx.choiceId, mainLastId)
    else for (const ln of ctx.lanes) link(ln.lastId, mainLastId)
  }
  const end = add({ id: 'end', kind: 'end', label: '结束', beatIdx: Math.max(0, beats.length - 1), col: mainCol })
  link(mainLastId, end.id)

  // 行号平整：同列节点从 0 连续编号（渲染前再按列重心排序微调）
  for (const col of [...rowOf.keys()]) {
    const inCol = nodes.filter((n) => n.col === col)
    inCol.forEach((n, i) => {
      n.row = i
    })
    rowOf.set(col, inCol.length)
  }
  return { nodes, edges }
}
