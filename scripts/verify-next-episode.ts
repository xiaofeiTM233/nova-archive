/**
 * 自检：多集故事的「下一话」接续表。
 *
 * 离线读数据包（与 `verify-groups.ts` 同一套路径约定），跑一遍分组 →
 * `buildEpisodeNextMap`，看每类多集故事到底接得上几篇、接的是谁。
 * 只想看结论时读最后一段打印。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { buildAllGroups } from '../src/features/collections/story-groups'
import { buildEpisodeSlots, episodeNextLabel } from '../src/features/reader/next-episode'
import type { CollectionKey } from '../src/features/collections/collection-meta'

const BASE = process.env.NOVA_DATA ?? join(process.cwd(), '..', 'story-data')
const j = <T>(p: string): T => JSON.parse(readFileSync(join(BASE, p), 'utf8')) as T

const collections = j<{ collections: unknown[] }>('catalog/collections.json').collections
const storyIndex = j<{ stories: Array<{ id: string; title: string; ownerId?: string }> }>(
  'stories/index.json',
).stories
const speakers = j<{ names: Record<string, string> }>('speakers.json')
const contacts = j<{ contacts: Array<{ id: string; name: string; signature?: string }> }>('contacts.json')

const contactById: Record<string, { name: string; signature?: string }> = {}
for (const c of contacts.contacts ?? []) contactById[c.id] = { name: c.name, signature: c.signature }

const groups = buildAllGroups({
  collections: collections as never,
  storyIndex: storyIndex as never,
  speakerNames: speakers.names,
  contactById,
  chapterById: {},
})

const titleById = new Map(storyIndex.map((s) => [s.id, s.title]))
const slots = buildEpisodeSlots(groups, (id) => titleById.get(id))

// 按分类统计：有「下一话」的篇目数 / 该分类总篇数
const perKey = new Map<CollectionKey, { withNext: number; total: number; samples: string[] }>()
for (const [key, cg] of groups) {
  const row = perKey.get(key) ?? { withNext: 0, total: 0, samples: [] }
  for (const set of cg.sets) {
    for (const item of set.items) {
      row.total += 1
      const slot = slots.get(item.id)
      if (slot !== undefined && slot.next !== null) {
        row.withNext += 1
        if (row.samples.length < 3) {
          row.samples.push(
            `${item.name} → ${episodeNextLabel(slot.next)}（${slot.seriesTitle} 第 ${slot.next.index}/${slot.total} 话）`,
          )
        }
      }
    }
  }
  perKey.set(key, row)
}

console.log('分类            有下一话 / 总篇数   示例')
for (const [key, row] of perKey) {
  console.log(
    key.padEnd(14) +
      `${String(row.withNext).padStart(3)} / ${String(row.total).padStart(4)}`.padEnd(18) +
      row.samples.join(' | '),
  )
}
console.log('\n接续表条目数：', slots.size)
