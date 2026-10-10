import { extractBeats } from '@/core/passes/beats'
import type { Story, StoryEntryKind, StoryRef } from '@/core/data/types'

/** 一条可检索的句子（台词 / 气泡 / 选项文案）。 */
export interface SearchDoc {
  storyId: string
  storyTitle: string
  category: string
  entry: StoryEntryKind
  /** beat 下标，用于跳转 /reader?at= 定位 */
  beatIdx: number
  /** 说话人显示名（选项文案为空串） */
  speaker: string
  text: string
  /** 小写副本，避免每次查询重复 toLowerCase */
  lower: string
}

export interface SearchIndex {
  docs: SearchDoc[]
  /** speaker -> 出现次数（用于筛选下拉，按频次降序） */
  speakers: Array<{ name: string; count: number }>
  categories: Array<{ name: string; count: number }>
}

/**
 * 逐篇解析并建立句级索引。
 * getStory 由调用方注入（复用 DataSource 缓存），onProgress 用于进度 UI。
 */
export async function buildSearchIndex(
  refs: StoryRef[],
  getStory: (ref: StoryRef) => Promise<Story>,
  speakerNames: Record<string, string>,
  onProgress?: (done: number, total: number) => void,
): Promise<SearchIndex> {
  const docs: SearchDoc[] = []
  const speakerCount = new Map<string, number>()
  const categoryCount = new Map<string, number>()
  let done = 0

  for (const ref of refs) {
    try {
      const story = await getStory(ref)
      const { beats } = extractBeats(story.commands, { speakers: speakerNames })
      for (let i = 0; i < beats.length; i++) {
        const b = beats[i]
        if (b.k === 'talk') {
          if (b.sticker) continue
          push(ref, b.speaker, b.text, i)
        } else if (b.k === 'bubble') {
          push(ref, b.speaker, b.text, i)
        } else if (b.k === 'choice') {
          for (const o of b.options) push(ref, '', o.title, i)
        }
      }
    } catch {
      // 单篇失败不影响整体索引
    }
    done++
    if (onProgress !== undefined && done % 25 === 0) onProgress(done, refs.length)
  }
  onProgress?.(refs.length, refs.length)

  function push(ref: StoryRef, speaker: string, text: string, beatIdx: number): void {
    const t = text.replace(/\s+/g, ' ').trim()
    if (t === '') return
    docs.push({
      storyId: ref.id,
      storyTitle: ref.title,
      category: ref.category,
      entry: ref.entry,
      beatIdx,
      speaker,
      text: t,
      lower: t.toLowerCase(),
    })
    if (speaker !== '') speakerCount.set(speaker, (speakerCount.get(speaker) ?? 0) + 1)
    categoryCount.set(ref.category, (categoryCount.get(ref.category) ?? 0) + 1)
  }

  const speakers = [...speakerCount.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
  const categories = [...categoryCount.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)

  return { docs, speakers, categories }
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
