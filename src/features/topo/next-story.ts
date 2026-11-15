/**
 * 主线「下一话」推导 —— 线路图拓扑顺序的唯一实现。
 *
 * 阅读器播完一话后要给出两个出口：返回线路图、播放下一条剧情。
 * 「下一条」不能按编号猜：编号在章内不连续（08A/08B/08C 是分叉、BT 关按游戏插位、
 * 追忆链挂在中段），只能按 `catalog/mainline-topo.json` 烘好的节点与边推导
 * （边 = 父关卡 → 子关卡，见 docs/data-model.md §4.11）。
 *
 * 规则（按优先级，逐条确定性）：
 * 1. **终局 BE 优先**：当前卡挂着终局小卡（`be`）→ 先播终局（场景结局就在这一卡之后）；
 *    一张卡挂多张终局时按挂载顺序依次播完，再接该卡的后继。
 * 2. **沿出边前进**：一个节点有多条出边（分叉）时，选与当前卡**车道最近**的那条
 *    （|lane − lane| 最小，同距取上侧 lane 小者），即「在 B 线上就继续走 B 线」；
 *    出边指向的关卡若没有剧本（战斗关 / 无存档），继续沿它的出边下探（最多 12 层）。
 * 3. **线尾回退**：没有可读后继（分支读完、终局播完）→ 按「阅读序」(depth, lane)
 *    取本章下一张可读卡。
 * 4. **跨章**：本章再无可读卡 → 下一章阅读序最前的一张（按钮文案改「下一章」）。
 * 5. 都没有 → null（不渲染「下一话」）。
 *
 * BE/终局小卡是**阅读顺序的一环**：它挂在所属卡正下方（同一列），播完所属卡就该接它
 * （如第八章 15B《蝴蝶效应》→ 终局《妈妈》）。终局卡自己不出边，播完最后一张终局后
 * 回到所属卡的后继（沿出边 → 阅读序 → 跨章）。
 */
import type { MainlineChapter, MainlineNode, MainlineTopo } from '@/core/data/types'

/** 主线线路图进入阅读器的来源（URL `from=`）；同时决定「返回线路图」回哪一页。 */
export type MainlineSource = 'mainline' | 'graph'

/**
 * 线路图 → 阅读器的 URL。
 * 带上来源与章号，阅读器才能知道播完后该回哪一页、该接哪一话
 * （不带这两项时阅读器按普通篇目处理，不渲染主线出口）。
 */
export function mainlineReaderUrl(
  storyId: string,
  chapterIndex: number,
  from: MainlineSource,
): string {
  const p = new URLSearchParams({
    story: storyId,
    from,
    chapter: String(chapterIndex),
  })
  return '/reader?' + p.toString()
}

/**
 * 「下一话」的 URL。
 * @param from 沿用当前来源，连播跨章后「返回」仍回到最初出发的那一页
 * @param mode 沿用当前阅读模式：播放模式直入播放且从头播（fresh=1，不吃上一遍的结尾进度）；
 *             全文模式保持全文，恢复该篇既有阅读位置
 */
export function nextStoryUrl(
  next: NextStoryRef,
  from: MainlineSource = 'mainline',
  mode: 'full' | 'play' = 'play',
): string {
  const p = new URLSearchParams({
    story: next.storyId,
    from,
    chapter: String(next.chapterIndex),
  })
  if (mode === 'play') {
    p.set('mode', 'play')
    p.set('fresh', '1')
  }
  return '/reader?' + p.toString()
}

/** 「返回线路图」的 URL：主线回对应章，整图页回整图。 */
export function backToGraphUrl(from: MainlineSource, chapterIndex: number): string {
  return from === 'graph' ? '/graph?map=mainline' : '/mainline?chapter=' + String(chapterIndex)
}

/** 「下一话」按钮文案（编号 + 关卡名；跨章时改用章名，避免两章的 01 分不清）。 */
export function nextStoryLabel(next: NextStoryRef): string {
  return next.nextChapter
    ? '下一章 · ' + next.chapterLabel
    : '下一话 · ' + next.code + (next.title !== '' ? ' ' + next.title : '')
}

export interface NextStoryRef {
  storyId: string
  /** 编号（01 / 08A / 终局 / BT03 / 幕间 上），跨章时不用 */
  code: string
  title: string
  /** 目标所在的章 —— `topo.chapters` 下标，与 `/mainline?chapter=N` 同一口径 */
  chapterIndex: number
  /** 目标章标题（第七章 / 特别篇 …），跨章时用于按钮文案 */
  chapterLabel: string
  /** true = 已经跨到下一章 */
  nextChapter: boolean
}

/** 章内脚本名 → 节点。含 BE 小卡：边可能指向 BE（下探时要能找到它）。 */
function indexScripts(ch: MainlineChapter): Map<string, MainlineNode> {
  const map = new Map<string, MainlineNode>()
  for (const n of ch.nodes) {
    map.set(n.script, n)
    for (const b of n.be ?? []) map.set(b.script, b)
  }
  return map
}

/** BE 小卡 → 挂载它的所属卡（终局播完后回到所属卡的后继）。 */
function indexBeParents(ch: MainlineChapter): Map<string, MainlineNode> {
  const map = new Map<string, MainlineNode>()
  for (const n of ch.nodes) {
    for (const b of n.be ?? []) map.set(b.script, n)
  }
  return map
}

function childrenOf(
  ch: MainlineChapter,
  node: MainlineNode,
  byScript: Map<string, MainlineNode>,
): MainlineNode[] {
  const out: MainlineNode[] = []
  for (const e of ch.edges ?? []) {
    if (e.from !== node.script || e.to === node.script) continue
    const t = byScript.get(e.to)
    if (t !== undefined) out.push(t)
  }
  return out
}

/** 一组候选里选「离当前车道最近」的；同距取上侧（lane 小），再按脚本名兜底保证确定性。 */
function closestLane(list: MainlineNode[], lane: number): MainlineNode {
  return [...list].sort(
    (a, b) =>
      Math.abs(a.lane - lane) - Math.abs(b.lane - lane) ||
      a.lane - b.lane ||
      a.depth - b.depth ||
      a.script.localeCompare(b.script),
  )[0]
}

/** 沿出边逐层下探，返回第一个可读节点（跳过战斗关 / 无存档关卡）。 */
function alongEdges(
  ch: MainlineChapter,
  from: MainlineNode,
  byScript: Map<string, MainlineNode>,
): MainlineNode | null {
  const seen = new Set<string>([from.script])
  let frontier = childrenOf(ch, from, byScript)
  for (let step = 0; step < 12 && frontier.length > 0; step++) {
    const readable = frontier.filter((n) => n.storyId !== undefined)
    if (readable.length > 0) return closestLane(readable, from.lane)
    const next: MainlineNode[] = []
    for (const n of frontier) {
      if (seen.has(n.script)) continue
      seen.add(n.script)
      for (const c of childrenOf(ch, n, byScript)) {
        if (!seen.has(c.script)) next.push(c)
      }
    }
    frontier = next
  }
  return null
}

/** 阅读序（列优先、列内按车道自上而下）：线尾兜底与跨章取首共用。 */
function readingOrder(ch: MainlineChapter): MainlineNode[] {
  return ch.nodes
    .filter((n) => n.storyId !== undefined)
    .sort((a, b) => a.depth - b.depth || a.lane - b.lane || a.script.localeCompare(b.script))
}

/** 阅读序里严格排在当前节点之后的第一张可读卡。 */
function afterInOrder(order: MainlineNode[], cur: MainlineNode): MainlineNode | null {
  for (const n of order) {
    if (n.depth > cur.depth || (n.depth === cur.depth && n.lane > cur.lane)) return n
  }
  return null
}

/**
 * 当前卡的下一条剧情（终局优先，出边次之，线尾回退兜底）。
 *
 * 终局小卡挂在所属卡正下方，属同一列：所属卡播完就接它的终局，一张卡挂多张终局时
 * 按挂载顺序播完，最后一张终局之后回到所属卡的后继（沿出边 → 阅读序 → 跨章）。
 */
function successorOf(
  ch: MainlineChapter,
  cur: MainlineNode,
  byScript: Map<string, MainlineNode>,
  beParents: Map<string, MainlineNode>,
): MainlineNode | null {
  const parent = beParents.get(cur.script)
  if (parent !== undefined) {
    const bes = parent.be ?? []
    const idx = bes.findIndex((b) => b.script === cur.script)
    const nextBe = idx >= 0 ? bes[idx + 1] : undefined
    if (nextBe !== undefined) return nextBe
    return alongEdges(ch, parent, byScript) ?? afterInOrder(readingOrder(ch), parent)
  }
  const bes = cur.be ?? []
  if (bes.length > 0) return bes[0]!
  return alongEdges(ch, cur, byScript) ?? afterInOrder(readingOrder(ch), cur)
}

/**
 * 求某一话的「下一条剧情」，并报告它落在哪一章。
 * @param topo   线路图数据（数据包不含时为 undefined → 返回 null，不渲染出口）
 * @param storyId 当前剧本 id（URL `?story=`）
 */
export function locateMainlineStory(
  topo: MainlineTopo | undefined,
  storyId: string | null,
): { chapterIndex: number; chapterLabel: string; next: NextStoryRef | null } | null {
  if (topo === undefined || storyId === null || storyId === '') return null
  for (let ci = 0; ci < topo.chapters.length; ci++) {
    const ch = topo.chapters[ci]
    const byScript = indexScripts(ch)
    const beParents = indexBeParents(ch)
    let cur: MainlineNode | undefined
    for (const n of byScript.values()) {
      if (n.storyId === storyId) {
        cur = n
        break
      }
    }
    if (cur === undefined) continue

    const next = successorOf(ch, cur, byScript, beParents)
    if (next !== null && next.storyId !== undefined) {
      return {
        chapterIndex: ci,
        chapterLabel: ch.label,
        next: {
          storyId: next.storyId,
          code: next.code,
          title: next.title,
          chapterIndex: ci,
          chapterLabel: ch.label,
          nextChapter: false,
        },
      }
    }
    // 本章读完（章尾 / BE 之后）：下一章阅读序第一张可读卡
    for (let ni = ci + 1; ni < topo.chapters.length; ni++) {
      const first = readingOrder(topo.chapters[ni])[0]
      if (first !== undefined && first.storyId !== undefined) {
        return {
          chapterIndex: ci,
          chapterLabel: ch.label,
          next: {
            storyId: first.storyId,
            code: first.code,
            title: first.title,
            chapterIndex: ni,
            chapterLabel: topo.chapters[ni].label,
            nextChapter: true,
          },
        }
      }
    }
    return { chapterIndex: ci, chapterLabel: ch.label, next: null }
  }
  return null
}

/** 只要「下一条」时的便捷封装。 */
export function findNextStory(
  topo: MainlineTopo | undefined,
  storyId: string | null,
): NextStoryRef | null {
  return locateMainlineStory(topo, storyId)?.next ?? null
}
