import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { buildAllGroups } from '../src/features/collections/story-groups'
import type { ActivityTheme } from '../src/core/data/types'

// 数据包根目录：优先 NOVA_DATA 环境变量，其次仓库同级的 story-data（不再写死本机绝对路径）
const BASE = process.env.NOVA_DATA ?? join(process.cwd(), '..', 'story-data')
const j = <T>(p: string): T => JSON.parse(readFileSync(join(BASE, p), 'utf8')) as T

const collections = j<{ collections: unknown[] }>('catalog/collections.json').collections
const storyIndex = j<{ stories: Array<{ id: string; title: string; ownerId?: string }> }>(
  'stories/index.json',
).stories
const speakers = j<{ names: Record<string, string> }>('speakers.json')
const contacts = j<{ contacts: Array<{ id: string; name: string; signature?: string }> }>('contacts.json')

// 活动期次对照表（数据包可选：没有它活动期次就不出图）
const activityThemeByPeriod: Record<number, ActivityTheme> = {}
const activityImageByStoryId: Record<string, string> = {}
try {
  const doc = j<{ themes?: ActivityTheme[] }>('catalog/activity-themes.json')
  for (const t of doc.themes ?? []) {
    activityThemeByPeriod[t.period] = t
    for (const [id, asset] of Object.entries(t.stories ?? {})) activityImageByStoryId[id.toLowerCase()] = asset
  }
} catch {
  // 旧数据包没有这张表
}

const contactById: Record<string, { name: string; signature?: string }> = {}
for (const c of contacts.contacts ?? []) contactById[c.id] = { name: c.name, signature: c.signature }

// 主线章节旁证：与 `useMainlineNodeInfo()` 同一套逻辑（篇目 id → 章节）离线复刻一份，
// 让自检能看出主线各组的章名 / 副题 / 竖版海报（chapter_stage_XX）认得对不对。
// 目录组 id 与线路图 chapter 不是一套编号，唯一能认的是两边都有的篇目 id。
interface TopoNode {
  storyId?: string
  banner?: string
  be?: TopoNode[]
}
interface TopoChapter {
  chapter: number
  label: string
  name: string
  era?: string
  image?: string
  nodes: TopoNode[]
}
const topo = j<{ chapters: TopoChapter[] }>('catalog/mainline-topo.json')
const mainlineChapterByStoryId: Record<
  string,
  { chapter: number; label: string; name: string; era?: string; image?: string; banner?: string }
> = {}
for (const ch of topo.chapters) {
  let banner: string | undefined
  const ids: string[] = []
  const walk = (n: TopoNode): void => {
    if (n.storyId !== undefined) ids.push(n.storyId)
    if (banner === undefined && n.banner !== undefined) banner = n.banner
    for (const b of n.be ?? []) walk(b)
  }
  for (const n of ch.nodes) walk(n)
  const ref = {
    chapter: ch.chapter,
    label: ch.label,
    name: ch.name,
    ...(ch.era !== undefined ? { era: ch.era } : {}),
    ...(ch.image !== undefined ? { image: ch.image } : {}),
    ...(banner !== undefined ? { banner } : {}),
  }
  for (const id of ids) mainlineChapterByStoryId[id.toLowerCase()] = ref
}

const fold = (file: string, table: string): Record<string, { title?: string; subtitle?: string; era?: string }> => {
  const raw = j<Record<string, string>>(file)
  const out: Record<string, { title?: string; subtitle?: string; era?: string }> = {}
  const re = new RegExp('^(' + table + '\\.\\d+)\\.(\\d+)$')
  for (const [k, v] of Object.entries(raw)) {
    const m = re.exec(k)
    if (!m) continue
    const e = out[m[1]] ?? {}
    if (m[2] === '1') e.title = v
    else if (m[2] === '2') e.subtitle = v
    else if (m[2] === '3') e.era = v
    out[m[1]] = e
  }
  return out
}

const groups = buildAllGroups({
  collections: collections as never,
  storyIndex: storyIndex as never,
  speakerNames: speakers.names ?? {},
  contactById,
  chapterById: fold('text/zh-CN/StoryChapter.json', 'StoryChapter'),
  novaChapterById: fold('text/zh-CN/StorySetChapter.json', 'StorySetChapter'),
  mainlineChapterByStoryId,
  activityThemeByPeriod,
  activityImageByStoryId,
})
const baseGroups = groups

// 「其它」兜底自检：塞两篇谁都不认领的篇目，确认它们落进 other 而不是被静默丢弃。
// 机器上已有 `gd_gacha` 固定落在 other，所以期望值是 3 组 3 篇（gd_gacha + 两篇样例）。
// 用 xxx_ 这种数据包里不存在的真前缀，避免与已有 idPrefix 规则撞车。
const withOrphans = buildAllGroups({
  collections: collections as never,
  storyIndex: [
    ...(storyIndex as never[]),
    { id: 'xxx_01', title: '未归类样例一', file: 'stories/xxx_01.json', category: 'special', entry: 'avg', commandCount: 12 },
    { id: 'yyy_02', title: '未归类样例二', file: 'stories/yyy_02.json', category: 'special', entry: 'avg', commandCount: 34 },
  ] as never,
  speakerNames: speakers.names ?? {},
  contactById,
  chapterById: fold('text/zh-CN/StoryChapter.json', 'StoryChapter'),
  novaChapterById: fold('text/zh-CN/StorySetChapter.json', 'StorySetChapter'),
  mainlineChapterByStoryId,
})
const otherG = withOrphans.get('other')
const otherReal = baseGroups.get('other') ?? null
console.log(
  `\n[自检] 其它分类：${otherG === undefined ? '未生成(0 篇时不出现)' : `${otherG.groupCount} 组 ${otherG.storyCount} 篇 → ${otherG.sets.map((s) => s.title).join(' / ')}`}`,
  `| 期望 ${(otherReal?.groupCount ?? 0) + 2} 组 ${(otherReal?.storyCount ?? 0) + 2} 篇（含真实数据里落在「其它」的 ${otherReal?.storyCount ?? 0} 篇）`)
let withTotal = 0
for (const g of [...withOrphans.values()]) withTotal += g.storyCount
console.log(`[自检] 注入 2 篇后总篇数 ${withTotal}（期望 ${storyIndex.length + 2}）`)

let total = 0
for (const g of [...groups.values()]) {
  total += g.storyCount
  const sizes = g.sets.map((s) => s.items.length)
  console.log(
    `${g.label.padEnd(6)} ${String(g.groupCount).padStart(3)} 组 ${String(g.storyCount).padStart(4)} 篇  组内 ${Math.min(...sizes)}–${Math.max(...sizes)}`,
  )
}
console.log('总篇数', total, '(期望 596)')

// 重复/遗漏检查：每篇必须恰好出现一次
const seen = new Map<string, string>()
for (const g of groups.values()) {
  for (const s of g.sets) {
    for (const it of s.items) {
      const prev = seen.get(it.id)
      if (prev !== undefined) console.log(`!! 重复：${it.id} 同时出现在 ${prev} 与 ${g.key}/${s.key}`)
      seen.set(it.id, `${g.key}/${s.key}`)
    }
  }
}
const missing = storyIndex.filter((s) => !seen.has(s.id))
if (missing.length > 0) {
  console.log(`!! 遗漏 ${missing.length} 篇：`)
  for (const m of missing.slice(0, 10)) console.log(`   ${m.id}  ${m.title}`)
}

const show = (k: string, n = 4): void => {
  const g = groups.get(k as never)
  if (g === undefined) {
    console.log(`\n== ${k} 空 ==`)
    return
  }
  console.log(`\n== ${g.label} 前 ${n} 组 ==`)
  for (const s of g.sets.slice(0, n)) {
    console.log(
      `- [${s.key}] ${s.title}${s.subtitle ? ` / ${s.subtitle}` : ''}（${s.items.length}）` +
        `${s.era !== undefined ? `  年份=${s.era}` : ''}` +
        `${s.stageImage !== undefined ? `  竖版图=${s.stageImage}` : ''}` +
        `${s.banner !== undefined ? `  卡面图=${s.banner}` : ''}`,
    )
    for (const it of s.items.slice(0, 4)) console.log(`    · ${it.name}${it.lines ? `  ${it.lines}句` : ''}`)
    if (s.items.length > 4) console.log(`    · …另 ${s.items.length - 4} 篇`)
  }
}
show('mainline', 12)
show('nova')
show('heartlink')
show('cg')
show('cg-npc', 4)
show('cg-standee', 2)
show('event')
show('commission-single', 3)
show('commission-multi', 3)
show('battle-bubble', 2)
show('other', 2)
