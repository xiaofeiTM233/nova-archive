// scripts/verify-search-time.ts
// 检索行时间回归：旁白年份/日期标记的识别表 + 真实数据包上「向上推到最近标记」的不变量。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { extractDocs } from '../src/core/passes/beats'
import { eraMarkerIn, timeMarkerIn, yearMarkerIn } from '../src/core/parse/time-markers'
import type { StoryCommand, StoryEntryKind } from '../src/core/data/types'

const BASE = process.env.NOVA_DATA ?? join(process.cwd(), '..', 'story-data')

let failed = 0
const check = (ok: boolean, message: string): void => {
  if (!ok) {
    failed += 1
    console.error('✗ ' + message)
  }
}

/** 词形识别的期望值：宁可少认，不要认错（比分 109:58 不是时间，时段词不收录）。 */
const TIME_CASES: ReadonlyArray<readonly [string, string]> = [
  ['星塔历996年猎月16日。', '猎月16日'],
  ['星塔历 1000年 猎月 14日', '猎月 14日'],
  ['第二天清晨', '第二天'],
  ['清晨，我独自一人走在埃摩灰城区。', ''],
  ['傍晚的时候，我们回到了万送屋。', ''],
  ['13:10 我们在咖啡店集合', '13:10'],
  ['比赛最终以109:58，琥珀的完胜告一段落。', ''],
  ['花月 26日 · 埃摩灰城区', '花月 26日'],
  ['什么都没有', ''],
]
for (const [text, want] of TIME_CASES) {
  const got = timeMarkerIn(text)
  check(got === want, `timeMarkerIn(${JSON.stringify(text)}) 应为 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`)
}

const YEAR_CASES: ReadonlyArray<readonly [string, string]> = [
  ['星塔历996年，魔王降临。', '星塔历996年'],
  ['。==W==星塔历996年猎月16日。', '星塔历996年'],
  ['星塔历 981年', '星塔历981年'],
  ['前星塔历 4 年', '前星塔历4年'],
  ['花月 26日', ''],
]
for (const [text, want] of YEAR_CASES) {
  const got = yearMarkerIn(text)
  check(got === want, `yearMarkerIn(${JSON.stringify(text)}) 应为 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`)
}

/** 年代词与年份同级：出现即整篇生效。 */
const ERA_CASES: ReadonlyArray<readonly [string, string]> = [
  ['“在遥远的过去，战火一路烧至北境的冰原……”', '遥远的过去'],
  ['星塔历996年，魔王降临。', '星塔历996年'],
  ['很久以前，有一位精灵。', ''],
  ['当年我在灰城区摆摊。', ''],
]
for (const [text, want] of ERA_CASES) {
  const got = eraMarkerIn(text)
  check(got === want, `eraMarkerIn(${JSON.stringify(text)}) 应为 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`)
}

if (!existsSync(BASE)) {
  console.log(`（跳过数据包断言：${BASE} 不存在）`)
} else {
  const readJson = <T>(p: string): T => JSON.parse(readFileSync(join(BASE, p), 'utf8')) as T
  const refs = readJson<{
    stories: Array<{ id: string; title: string; category: string; entry: StoryEntryKind }>
  }>('stories/index.json').stories
  const files = new Set(readdirSync(join(BASE, 'stories')).map((f) => f.replace(/\.json$/, '')))
  const speakers = readJson<{ names: Record<string, string> }>('speakers.json').names

  let docs = 0
  let stamped = 0
  let withEra = 0
  const storiesWithEra = new Set<string>()
  for (const ref of refs) {
    if (!files.has(ref.id)) continue
    const story = readJson<{ commands: StoryCommand[] }>('stories/' + ref.id + '.json')
    const extracted = extractDocs(ref, story.commands, speakers)
    let seenTime: string | null = null
    let seenEra: string | null = null
    for (const d of extracted) {
      docs += 1
      check(typeof d.time === 'string', `${ref.id} 的每一条都应带 time 字段`)
      check(typeof d.era === 'string', `${ref.id} 的每一条都应带 era 字段`)
      // 向上推的语义：标记只增不减，一旦出现就不会再回到空
      if (seenTime !== null) {
        check(d.time !== '', `${ref.id} @${d.beatIdx}：时间标记出现后不应再变回空（上一处是「${seenTime}」）`)
        check(d.time === seenTime || d.kind === 'scene' || d.kind === 'talk', `${ref.id} @${d.beatIdx}：只有场景行与台词行可以改写时间`)
      }
      if (seenEra !== null) {
        check(d.era !== '', `${ref.id} @${d.beatIdx}：年份出现后不应再变回空（上一处是「${seenEra}」）`)
        check(d.era === seenEra || d.kind === 'talk', `${ref.id} @${d.beatIdx}：只有台词行（旁白）可以改写年份`)
      }
      if (d.time !== '') {
        stamped += 1
        seenTime = d.time
      }
      if (d.era !== '') {
        withEra += 1
        seenEra = d.era
        storiesWithEra.add(d.storyId)
      }
      // 场景行自身的时间必须与它的场景标题一致（有标题就有时间）
      if (d.kind === 'scene') check(d.time !== '', `${ref.id} @${d.beatIdx}：场景行应带时间`)
      // 全占位的场景标题（??:?? · ??月 ??日 · ????）不能当未知回退，得整条带上（含地点）
      if (d.kind === 'scene' && d.text.startsWith('?')) {
        check(d.time.includes(' · '), `${ref.id} @${d.beatIdx}：全占位场景应完整保留标题，实际「${d.time}」`)
      }
    }
  }

  check(stamped > 0, '真实数据包上应当有条目拿到时间标记')
  check(withEra > 0, '真实数据包上应当有条目拿到年份标记')

  // 章节时代是主线篇目的年份兜底，缺了就等于跨章显示不出年份
  const topo = readJson<{ chapters: Array<{ era?: string; nodes: Array<{ storyId?: string }> }> }>('catalog/mainline-topo.json')
  const topoEra = new Map<string, string>()
  for (const ch of topo.chapters) {
    const era = (ch.era ?? '').replace(/\s+/g, '')
    if (era === '') continue
    for (const n of ch.nodes) if (n.storyId !== undefined && !topoEra.has(n.storyId)) topoEra.set(n.storyId, era)
  }
  const known = refs.filter((r) => files.has(r.id) && (storiesWithEra.has(r.id) || topoEra.has(r.id))).length
  console.log(
    `时间标记：${stamped}/${docs} 条（${((stamped / docs) * 100).toFixed(1)}%）；` +
      `年份：${withEra}/${docs} 条，覆盖 ${storiesWithEra.size} 篇；` +
      `加上线路图章节时代共 ${known} 篇能显示年份`,
  )
}

if (failed > 0) {
  console.error(`✗ ${failed} 项断言失败`)
  process.exitCode = 1
} else {
  console.log('✓ 检索行时间断言全部通过')
}
