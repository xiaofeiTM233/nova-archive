// scripts/verify-search.ts
// 搜索页分组/筛选的纯函数回归：拿真实数据包里的索引跑一遍，断言排序、计数与筛选一致。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  EMPTY_FILTERS,
  categoryLabel,
  computeFacets,
  filterHits,
  groupHits,
} from '../src/features/search/results'
import type { SearchDoc } from '../src/core/data/types'

const BASE = process.env.NOVA_DATA ?? join(process.cwd(), '..', 'story-data')
const readJson = <T>(p: string): T => JSON.parse(readFileSync(join(BASE, p), 'utf8')) as T

const docs = readJson<{ docs: SearchDoc[] }>('search/search-index.json').docs
const refs = readJson<{ stories: Array<{ id: string; title: string }> }>('stories/index.json').stories

const orderById = new Map<string, number>()
refs.forEach((r, i) => orderById.set(r.id, i))
const titleOf = (id: string, fallback: string): string => (fallback !== '' ? fallback : id)
const orderOf = (id: string): number => orderById.get(id) ?? Number.MAX_SAFE_INTEGER

let failed = 0
const check = (ok: boolean, message: string): void => {
  if (!ok) {
    failed += 1
    console.error('✗ ' + message)
  }
}

const query = process.argv[2] ?? '许愿箱'
const q = query.toLowerCase()
const hits = docs.filter((d) => d.lower.includes(q))
const groups = groupHits(hits, titleOf, orderOf)

check(hits.length > 0, `关键词「${query}」在 ${docs.length} 条索引里应当有命中`)
check(
  groups.reduce((n, g) => n + g.hits.length, 0) === hits.length,
  '分组后命中总数应当等于命中全集',
)
check(new Set(groups.map((g) => g.storyId)).size === groups.length, '同一篇目不应出现两个分组')

const rankOf: Record<string, number> = {
  mainline: 0,
  special: 1,
  character: 2,
  cg: 3,
  event: 4,
  commission: 5,
  bubble: 6,
  'battle-bubble': 7,
}
for (let i = 1; i < groups.length; i += 1) {
  const a = rankOf[groups[i - 1].category] ?? 99
  const b = rankOf[groups[i].category] ?? 99
  check(a <= b, `篇目分组应按分类优先级排列：${groups[i - 1].storyId}(${a}) 在 ${groups[i].storyId}(${b}) 之前`)
}
for (const g of groups) {
  for (let i = 1; i < g.hits.length; i += 1) {
    check(g.hits[i - 1].beatIdx <= g.hits[i].beatIdx, `${g.storyId} 篇内命中应按 beatIdx 升序`)
  }
}

const facets = computeFacets(hits, titleOf)
check(
  facets.speakers.reduce((n, s) => n + s.count, 0) === hits.filter((d) => d.speaker !== '').length,
  '说话人选项计数之和应等于有说话人的命中数',
)
check(facets.categories.reduce((n, c) => n + c.count, 0) === hits.length, '分类选项计数之和应等于命中数')
check(facets.stories.reduce((n, s) => n + s.count, 0) === hits.length, '篇目选项计数之和应等于命中数')

const speaker = facets.speakers[0]?.name ?? ''
const filtered = filterHits(hits, { ...EMPTY_FILTERS, speakers: [speaker] })
check(
  filtered.every((d) => d.speaker === speaker),
  `按说话人「${speaker}」筛选后不应混入其他说话人`,
)
check(filtered.length === facets.speakers[0]?.count, '筛选后的条数应等于该说话人的计数')
const two = facets.speakers.slice(0, 2).map((s) => s.name)
const merged = filterHits(hits, { ...EMPTY_FILTERS, speakers: two })
check(
  merged.length === facets.speakers.slice(0, 2).reduce((n, s) => n + s.count, 0),
  '多选说话人是并集，条数应等于各自计数之和',
)
check(filterHits(hits, EMPTY_FILTERS).length === hits.length, '空筛选不应改变命中集')

const categories = [...new Set(hits.map((d) => d.category))].sort()
console.log(
  `关键词「${query}」：${hits.length} 条 / ${groups.length} 篇；` +
    `分类 ${categories.map((c) => categoryLabel(c)).join('、')}；` +
    `说话人 ${facets.speakers.length} 个；前 3 篇 ${groups
      .slice(0, 3)
      .map((g) => g.storyId + '(' + g.hits.length + ')')
      .join(' ')}`,
)
if (failed > 0) {
  console.error(`✗ ${failed} 项断言失败`)
  process.exitCode = 1
} else {
  console.log('✓ 搜索分组与筛选断言全部通过')
}
