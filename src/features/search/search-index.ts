import type { SearchDoc } from '@/core/data/types'

// 句级提取在 core/passes/beats（供主线程 / Worker / 数据包构建脚本三方共用）
export { extractDocs } from '@/core/passes/beats'
export type { SearchDoc }

/**
 * 索引格式版本。提取口径（收录哪些 beat）变化时 +1：
 * 索引指纹里带上它，旧缓存自动失效，随包预置索引也按下面的 presetIsCurrent 判定。
 * v2：新增场景标题（SetSceneHeading）。
 */
export const INDEX_REVISION = 2

/**
 * 随包预置索引是否可用。
 *
 * v1 的预置索引没有 `kind` 字段（只收台词/选项，搜不到场景），直接沿用会让用户永远搜不到场景，
 * 所以缺 kind 就判为过期，回退到 Worker 运行时建索引（建完就落缓存，只付一次代价）。
 * 空索引不算过期：那是「这包确实没内容」，不是格式旧。
 */
export function presetIsCurrent(docs: readonly unknown[]): boolean {
  for (const d of docs) {
    const kind = (d as { kind?: unknown } | null | undefined)?.kind
    if (kind !== 'talk' && kind !== 'bubble' && kind !== 'choice' && kind !== 'scene') return false
  }
  return true
}

export interface SearchIndex {
  docs: SearchDoc[]
  /** speaker -> 出现次数（用于筛选下拉，按频次降序） */
  speakers: Array<{ name: string; count: number }>
  categories: Array<{ name: string; count: number }>
}

/** docs → 完整索引（统计说话人/分类频次）。 */
export function finalizeIndex(docs: SearchDoc[]): SearchIndex {
  const speakerCount = new Map<string, number>()
  const categoryCount = new Map<string, number>()
  for (const d of docs) {
    if (d.speaker !== '') speakerCount.set(d.speaker, (speakerCount.get(d.speaker) ?? 0) + 1)
    categoryCount.set(d.category, (categoryCount.get(d.category) ?? 0) + 1)
  }
  return {
    docs,
    speakers: [...speakerCount.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    categories: [...categoryCount.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  }
}

/**
 * 简单包含匹配（数据规模 ~10^5，线性扫描足够快）。
 *
 * 不在这里截断：页面要按篇目归组、给出每篇命中数与筛选选项，必须先拿到命中全集；
 * 元素只是索引里的引用，留全集不额外占多少内存，真正控量交给分组折叠。
 */
export function runSearch(index: SearchIndex, query: string): { hits: SearchDoc[]; total: number } {
  const q = query.trim().toLowerCase()
  if (q === '') return { hits: [], total: 0 }
  const hits: SearchDoc[] = []
  for (const d of index.docs) {
    if (d.lower.includes(q)) hits.push(d)
  }
  return { hits, total: hits.length }
}
