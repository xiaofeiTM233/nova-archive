// 映射页的纯计算层：文本表折叠 + 行组装 + 搜索过滤。
// 独立于组件：行组装依赖「目录树 + 三张文本表 + AvgCharacter 原表」，抽成纯函数才能用桩数据直接测。
import type { AvgCharacterRecord, Collection, StoryRef } from '@/core/data/types'

export interface AvgCharacterRow {
  // 角色 id（`avg1_103` / `avg3_100` / `0`）
  id: string
  // 显示名；空串 = 运行时不画名牌
  name: string
  // 后缀（旁白 / 玩家 / 主角立绘）
  surfix?: string
  // 名牌底色（`#RRGGBB`）
  nameBgColor?: string
  // 复用目标 id：该条沿用另一条的角色设定
  reuse?: string
  // 复用目标的名字（便于人读；目标不在表内时为空）
  reuseName?: string
  // 资源版本号
  ver?: string
  // 运行时不画名牌（name 为空）
  hidden: boolean
}

// AvgCharacter 原表 → 表格行；`reuse` 顺手解析出目标名字（指向谁一眼可见）。
export function buildAvgCharacterRows(records: AvgCharacterRecord[]): AvgCharacterRow[] {
  const nameById = new Map<string, string>()
  for (const r of records) {
    if (r.name !== undefined && r.name !== '') nameById.set(r.id, r.name)
  }
  return records.map((r) => ({
    id: r.id,
    name: r.name ?? '',
    surfix: r.surfix,
    nameBgColor: r.nameBgColor,
    reuse: r.reuse,
    reuseName: r.reuse !== undefined ? nameById.get(r.reuse) : undefined,
    ver: r.ver,
    hidden: (r.name ?? '') === '',
  }))
}

// 搜索：命中 id / 名字 / 后缀 / 复用目标（id 或名字）。
export function filterAvgCharacterRows(rows: AvgCharacterRow[], query: string): AvgCharacterRow[] {
  const q = query.trim().toLowerCase()
  if (q === '') return rows
  return rows.filter((r) =>
    r.id.toLowerCase().includes(q) ||
    r.name.toLowerCase().includes(q) ||
    (r.surfix ?? '').toLowerCase().includes(q) ||
    (r.reuse ?? '').toLowerCase().includes(q) ||
    (r.reuseName ?? '').toLowerCase().includes(q),
  )
}

// 章体系：主线章节 / 诺瓦异闻故事集 / 通用章表（旅人篇）
export type ChapterSystem = '主线' | '诺瓦异闻' | '通用'

export interface ChapterStoryRow {
  // 篇目 id
  id: string
  // 篇目标题
  title: string
}

export interface ChapterRow {
  system: ChapterSystem
  // 章 id：主线为目录组 id（`00`…`10`）；异闻为 `stsp_01`；通用为 `1`…`3`
  id: string
  // 文本表键：`StoryChapter.1` / `StorySetChapter.1001` / `Chapter.1`
  tableKey: string
  // 章名（取不到时退回章 id）
  title: string
  // 副题（`Chapter` 表里是章节简介）
  subtitle?: string
  // 纪元（主线 `StoryChapter.N.3`）
  era?: string
  // 该章篇目
  stories: ChapterStoryRow[]
}

// 一张文本表折成 `{ '<Table>.<id>': { title, subtitle, era } }`（1=名称，2=副题，3=纪元）。
export function foldChapterTable(
  table: Record<string, string>,
  name: string,
): Record<string, { title?: string; subtitle?: string; era?: string }> {
  const out: Record<string, { title?: string; subtitle?: string; era?: string }> = {}
  const re = new RegExp('^(' + name + '\\.[^.]+)\\.(\\d+)$')
  for (const [key, value] of Object.entries(table)) {
    const m = re.exec(key)
    if (m === null || typeof value !== 'string') continue
    // m[1] 是完整表键（`StoryChapter.1`），m[2] 是字段号（1=名称，2=副题，3=纪元）
    const entry = out[m[1]] ?? {}
    if (m[2] === '1') entry.title = value
    else if (m[2] === '2') entry.subtitle = value
    else if (m[2] === '3') entry.era = value
    out[m[1]] = entry
  }
  return out
}

// 主线目录组 id（`00`…`10`）→ 文本表键（`StoryChapter.1`…`StoryChapter.11`）；目录树组 id 从 0 起而文本表从 1 起，所以 +1。
export function mainlineChapterKey(groupId: string): string {
  const n = Number(groupId)
  return Number.isFinite(n) ? `StoryChapter.${n + 1}` : `StoryChapter.${groupId}`
}

// 诺瓦异闻组 id（`stsp_01`）→ 文本表键（`StorySetChapter.1001`）。
export function novaChapterKey(groupId: string): string {
  const m = /^stsp_?(\d+)$/i.exec(groupId)
  return `StorySetChapter.${m !== null ? 1000 + Number(m[1]) : 0}`
}

// 诺瓦异闻篇目 id（`stsp_03_01`）→ 所属组 id（`stsp_03`）。
export function novaGroupId(storyId: string): string | null {
  const m = /^(stsp_?\d+)_\d+$/i.exec(storyId)
  return m !== null ? m[1].toLowerCase() : null
}

// 目录树 → 章行：主线取 `kind='mainline'` 的数字组（组 id 即章号）、诺瓦异闻按 `stsp_NN` 前缀归组、通用取 `Chapter` 表本身。
export function buildChapterRows(
  collections: Collection[],
  text: {
    storyChapter: Record<string, { title?: string; subtitle?: string; era?: string }>
    storySetChapter: Record<string, { title?: string; subtitle?: string; era?: string }>
    chapter: Record<string, { title?: string; subtitle?: string; era?: string }>
  },
): ChapterRow[] {
  const rows: ChapterRow[] = []
  const mainline = collections.find((c) => c.kind === 'mainline')

  // 主线：数字组 = 章
  if (mainline !== undefined) {
    for (const g of mainline.groups) {
      if (!/^\d+$/.test(g.id)) continue
      const key = mainlineChapterKey(g.id)
      const t = text.storyChapter[key]
      rows.push({
        system: '主线',
        id: g.id,
        tableKey: key,
        title: t?.title ?? `第 ${Number(g.id) + 1} 章`,
        subtitle: t?.subtitle,
        era: t?.era,
        stories: g.stories.map((s) => ({ id: s.id, title: s.title })),
      })
    }
  }

  // 主线特殊篇组（目录树里的 `sp` 组）：里面混着诺瓦异闻篇目，主线自己的那部分对应文本表里没被数字组占用的那一章（如 `StoryChapter.11`＝特别篇·完璧之庭·微尘破晓）。
  if (mainline !== undefined) {
    const used = new Set(rows.map((r) => r.tableKey))
    const leftovers = Object.keys(text.storyChapter)
      .filter((k) => !used.has(k))
      .sort((a, b) => Number(b.split('.')[1]) - Number(a.split('.')[1]))
    for (const g of mainline.groups) {
      if (/^\d+$/.test(g.id)) continue
      const stories = g.stories.filter((s) => novaGroupId(s.id) === null)
      if (stories.length === 0) continue
      const key = leftovers.shift()
      const t = key !== undefined ? text.storyChapter[key] : undefined
      rows.push({
        system: '主线',
        id: g.id,
        tableKey: key ?? `StoryChapter.${g.id}`,
        title: t?.title ?? '特殊篇',
        subtitle: t?.subtitle,
        era: t?.era,
        stories: stories.map((s) => ({ id: s.id, title: s.title })),
      })
    }
  }

  // 诺瓦异闻：篇目按 `stsp_NN` 归组（目录树把它们塞在主线目录的 `sp` 组里）
  const novaGroups = new Map<string, ChapterStoryRow[]>()
  for (const c of collections) {
    for (const g of c.groups) {
      for (const s of g.stories) {
        const gid = novaGroupId(s.id)
        if (gid === null) continue
        const list = novaGroups.get(gid) ?? []
        list.push({ id: s.id, title: s.title })
        novaGroups.set(gid, list)
      }
    }
  }
  for (const [gid, stories] of novaGroups) {
    const key = novaChapterKey(gid)
    const t = text.storySetChapter[key]
    rows.push({
      system: '诺瓦异闻',
      id: gid,
      tableKey: key,
      title: t?.title ?? gid,
      subtitle: t?.subtitle,
      stories: stories.sort((a, b) => a.id.localeCompare(b.id)),
    })
  }

  // 通用章表：`Chapter.N`（旅人篇章位，没有篇目挂靠）
  for (const [key, t] of Object.entries(text.chapter)) {
    rows.push({
      system: '通用',
      id: key.slice('Chapter.'.length),
      tableKey: key,
      title: t.title ?? key,
      subtitle: t.subtitle,
      stories: [],
    })
  }

  return sortChapterRows(rows)
}

// 排序：主线按章号、异闻按编号、通用按 id；体系之间按「主线 → 异闻 → 通用」。
export function sortChapterRows(rows: ChapterRow[]): ChapterRow[] {
  const order: Record<ChapterSystem, number> = { 主线: 0, 诺瓦异闻: 1, 通用: 2 }
  return [...rows].sort((a, b) => {
    if (order[a.system] !== order[b.system]) return order[a.system] - order[b.system]
    return chapterNumber(a) - chapterNumber(b)
  })
}

function chapterNumber(row: ChapterRow): number {
  // 主线按文本表键里的章号排（`StoryChapter.11` → 11，特殊篇组 `sp` 也落对位），异闻按组号（`stsp_07` → 7），通用按章号（`1` → 1）。
  if (row.system === '主线') {
    const n = Number(row.tableKey.split('.').pop())
    return Number.isFinite(n) ? n : 0
  }
  const m = /(\d+)/.exec(row.id)
  return m !== null ? Number(m[1]) : 0
}

// 搜索：命中章 id / 章名 / 副题 / 纪元 / 篇目标题或篇目 id。
export function filterChapterRows(rows: ChapterRow[], query: string): ChapterRow[] {
  const q = query.trim().toLowerCase()
  if (q === '') return rows
  return rows.filter(
    (r) =>
      r.id.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      (r.subtitle ?? '').toLowerCase().includes(q) ||
      (r.era ?? '').toLowerCase().includes(q) ||
      r.stories.some(
        (s) => s.id.toLowerCase().includes(q) || s.title.toLowerCase().includes(q),
      ),
  )
}

// 篇目 id → 篇目标题（读档页按 id 找标题时用）。
export function storyTitleById(collections: Collection[]): Map<string, string> {
  const map = new Map<string, string>()
  for (const c of collections) {
    for (const g of c.groups) {
      for (const s of g.stories) map.set(s.id, s.title)
    }
  }
  return map
}

// 篇目引用 → 表格行（测试用桩数据构造）。
export function toStoryRows(refs: StoryRef[]): ChapterStoryRow[] {
  return refs.map((s) => ({ id: s.id, title: s.title }))
}
