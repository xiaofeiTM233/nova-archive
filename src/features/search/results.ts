// src/features/search/results.ts
import type { SearchDoc } from '@/core/data/types'
import { plainOfRaw } from '@/core/parse/markup'

/** 检索结果里出现的分类 → 中文名；未登记的分类原样显示。 */
const CATEGORY_LABEL: Readonly<Record<string, string>> = {
  mainline: '主线',
  special: '特别篇',
  prologue: '序章',
  character: '角色',
  cg: 'CG',
  event: '活动',
  bubble: '气泡',
  'battle-bubble': '战斗气泡',
  commission: '委托',
  sidestory: '支线',
  dating: '约会',
  secret: '秘闻',
  'npc-bond': '羁绊',
}

/** 篇目分组顺序：主线在前，气泡/战斗气泡在后（篇目表本身按分类块排列，气泡排最前）。 */
const CATEGORY_RANK: Readonly<Record<string, number>> = {
  mainline: 0,
  special: 1,
  character: 2,
  cg: 3,
  event: 4,
  commission: 5,
  bubble: 6,
  'battle-bubble': 7,
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABEL[category] ?? category
}

function categoryRank(category: string): number {
  return CATEGORY_RANK[category] ?? 99
}

/** 前端二次筛选：分类 / 说话人 / 篇目，每个维度可多选，空数组表示不限。 */
export interface ResultFilters {
  categories: readonly string[]
  speakers: readonly string[]
  storyIds: readonly string[]
}

export const EMPTY_FILTERS: ResultFilters = { categories: [], speakers: [], storyIds: [] }

/**
 * 结果行左侧的标签：场景标题标「场景」、空说话人标「旁白」（与阅读器一致），其余用名字。
 * 场景没有说话人，若一律叫「旁白」会和旁白台词混成一类，看不出这行其实是「时间/地点」。
 */
export function docLabel(doc: SearchDoc): string {
  if (doc.kind === 'scene') return '场景'
  return doc.speaker === '' ? '旁白' : doc.speaker
}

export function hasFilters(f: ResultFilters): boolean {
  return f.categories.length > 0 || f.speakers.length > 0 || f.storyIds.length > 0
}

export function filterHits(hits: readonly SearchDoc[], f: ResultFilters): SearchDoc[] {
  if (!hasFilters(f)) return hits.slice()
  return hits.filter(
    (h) =>
      (f.categories.length === 0 || f.categories.includes(h.category)) &&
      (f.speakers.length === 0 || f.speakers.includes(h.speaker)) &&
      (f.storyIds.length === 0 || f.storyIds.includes(h.storyId)),
  )
}

export interface FacetEntry {
  name: string
  count: number
}

export interface StoryFacet {
  storyId: string
  title: string
  count: number
}

/**
 * 筛选器选项取自**当前命中的全集**，不是整库 —— 结果只有 6 个人说话时就只列 6 个，
 * 不必让用户在 600 多个名字里翻（旧版就是硬截前 120 个）。
 */
export interface SearchFacets {
  speakers: FacetEntry[]
  categories: FacetEntry[]
  stories: StoryFacet[]
}

export function computeFacets(
  hits: readonly SearchDoc[],
  titleOf: (storyId: string, fallback: string) => string,
): SearchFacets {
  const speakers = new Map<string, number>()
  const categories = new Map<string, number>()
  const stories = new Map<string, number>()
  for (const h of hits) {
    if (h.speaker !== '') speakers.set(h.speaker, (speakers.get(h.speaker) ?? 0) + 1)
    categories.set(h.category, (categories.get(h.category) ?? 0) + 1)
    stories.set(h.storyId, (stories.get(h.storyId) ?? 0) + 1)
  }
  return {
    speakers: entries(speakers),
    categories: entries(categories),
    stories: [...stories.entries()]
      .map(([storyId, count]) => ({ storyId, title: titleOf(storyId, storyId), count }))
      .sort((a, b) => b.count - a.count || a.storyId.localeCompare(b.storyId)),
  }
}

function entries(m: Map<string, number>): FacetEntry[] {
  return [...m.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** 长句只截命中附近一段，否则两行截断会把命中截没 */
const LONG_TEXT = 96
const KEEP_HEAD = 16
const WINDOW_HEAD = 24
const WINDOW_TAIL = 64

export interface Snippet {
  text: string
  /** 前面/后面还有内容（渲染成省略号） */
  lead: boolean
  tail: boolean
}

/**
 * 命中靠后且原文偏长时给一段以命中为中心的摘录；短句、或命中本来就在开头时返回 null，
 * 让调用方按原样渲染（那样还能保住 ruby/配色）。
 */
/**
 * 命中版本：检索跨性别与配音语言，结果行要展示「含关键词的那一版」，
 * 否则用户搜到的是男主台词，行里却显示女主那句，看起来像搜错了。
 */
export function matchedText(doc: SearchDoc, query: string): string {
  const q = query.trim().toLowerCase()
  if (q === '') return doc.text
  if (doc.lower.includes(q)) return doc.text
  return doc.variants?.find((v) => v.toLowerCase().includes(q)) ?? doc.text
}

export function snippetFor(doc: SearchDoc, query: string, mode: 'rendered' | 'raw'): Snippet | null {
  const q = query.trim().toLowerCase()
  if (q === '') return null
  const raw = matchedText(doc, query)
  const source = mode === 'raw' ? raw : plainOfRaw(raw)
  if (source.length <= LONG_TEXT) return null
  const at = source.toLowerCase().indexOf(q)
  if (at < 0 || at <= KEEP_HEAD) return null
  const start = Math.max(0, at - WINDOW_HEAD)
  const end = Math.min(source.length, at + q.length + WINDOW_TAIL)
  return { text: source.slice(start, end), lead: start > 0, tail: end < source.length }
}

export interface StoryGroup {
  storyId: string
  title: string
  category: string
  hits: SearchDoc[]
}

/**
 * 按篇目归组：篇目顺序沿用篇目表顺序（与档案库一致），篇目内按台词在剧本里的先后。
 * 结果里只出现过的篇目才建组。
 */
export function groupHits(
  hits: readonly SearchDoc[],
  titleOf: (storyId: string, fallback: string) => string,
  orderOf: (storyId: string) => number,
): StoryGroup[] {
  const groups = new Map<string, StoryGroup>()
  for (const h of hits) {
    let g = groups.get(h.storyId)
    if (g === undefined) {
      g = { storyId: h.storyId, title: titleOf(h.storyId, h.storyTitle), category: h.category, hits: [] }
      groups.set(h.storyId, g)
    }
    g.hits.push(h)
  }
  for (const g of groups.values()) g.hits.sort((a, b) => a.beatIdx - b.beatIdx)
  return [...groups.values()].sort(
    (a, b) =>
      categoryRank(a.category) - categoryRank(b.category) ||
      orderOf(a.storyId) - orderOf(b.storyId) ||
      b.hits.length - a.hits.length ||
      a.storyId.localeCompare(b.storyId),
  )
}
