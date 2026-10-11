import type { SearchDoc } from '@/core/data/types'

// 句级提取在 core/passes/beats（供主线程 / Worker / 数据包构建脚本三方共用）
export { extractDocs } from '@/core/passes/beats'
export type { SearchDoc }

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

export interface SearchFilters {
  category: string
  speaker: string
}

/** 简单包含匹配（数据规模 ~10^5，线性扫描足够快）。 */
export function runSearch(
  index: SearchIndex,
  query: string,
  filters: SearchFilters,
  limit = 300,
): { hits: SearchDoc[]; total: number; truncated: boolean } {
  const q = query.trim().toLowerCase()
  if (q === '') return { hits: [], total: 0, truncated: false }
  const hits: SearchDoc[] = []
  let total = 0
  for (const d of index.docs) {
    if (filters.category !== '' && d.category !== filters.category) continue
    if (filters.speaker !== '' && d.speaker !== filters.speaker) continue
    if (d.lower.includes(q) === false) continue
    total++
    if (hits.length < limit) hits.push(d)
  }
  return { hits, total, truncated: total > hits.length }
}
