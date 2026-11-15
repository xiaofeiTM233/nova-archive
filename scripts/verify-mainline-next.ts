/**
 * 自检：主线「下一话」推导（`features/topo/next-story.ts`）。
 *
 * 离线读数据包（与 `verify-groups.ts` 同一套路径约定），核对三件事：
 * 1. **终局 BE 在阅读序里**：挂了终局的卡，下一话就是它的第一张终局；终局播完接下一张，
 *    终局播完接所属卡的后继（第八章 15B《蝴蝶效应》→ 终局《妈妈》→ 第九章）。
 * 2. **推导连通**：每张可读卡（含终局）都能推出下一条，全书只有最后一话没有下一话。
 * 3. **不成环**：从任意卡连推不会绕回自己。
 *
 * 只想看结论时读最后一段打印。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { findNextStory, locateMainlineStory } from '../src/features/topo/next-story'
import type { MainlineNode, MainlineTopo } from '../src/core/data/types'

// 数据包根目录：优先 NOVA_DATA 环境变量，其次仓库同级的 story-data（不再写死本机绝对路径）
const BASE = process.env.NOVA_DATA ?? join(process.cwd(), '..', 'story-data')
const topo = JSON.parse(
  readFileSync(join(BASE, 'catalog', 'mainline-topo.json'), 'utf8'),
) as MainlineTopo

let fail = 0
function check(name: string, cond: boolean, extra?: string): void {
  if (cond) {
    console.log('  ✓ ' + name)
  } else {
    fail++
    console.log('  ✗ ' + name + (extra !== undefined ? ' — ' + extra : ''))
  }
}

/** 全书可读卡（含挂在父卡下的终局小卡）。 */
function readableCards(): Array<{ chapter: number; label: string; node: MainlineNode }> {
  const out: Array<{ chapter: number; label: string; node: MainlineNode }> = []
  for (const [ci, ch] of topo.chapters.entries()) {
    for (const n of ch.nodes) {
      if (n.storyId !== undefined) out.push({ chapter: ci, label: ch.label, node: n })
      for (const b of n.be ?? []) {
        if (b.storyId !== undefined) out.push({ chapter: ci, label: ch.label, node: b })
      }
    }
  }
  return out
}

console.log('chapters:', topo.chapters.length)
console.log(
  '可读卡（含终局）:',
  readableCards().length,
  '｜其中终局:',
  topo.chapters.reduce(
    (sum, ch) => sum + ch.nodes.reduce((s, n) => s + (n.be?.length ?? 0), 0),
    0,
  ),
)

/* 1. 终局 BE 参与阅读序 */
console.log('\n[1] 终局在阅读序里')
for (const ch of topo.chapters) {
  for (const n of ch.nodes) {
    const bes = n.be ?? []
    if (bes.length === 0) continue
    const first = findNextStory(topo, n.storyId!)
    check(
      `${ch.label} ${n.code} ${n.script} → 终局 ${bes[0]!.script}`,
      first?.storyId === bes[0]!.storyId,
      `实际 ${first?.storyId ?? '无'}`,
    )
    for (let i = 0; i < bes.length; i++) {
      const nx = findNextStory(topo, bes[i]!.storyId!)
      const expect = bes[i + 1]?.storyId
      if (expect !== undefined) {
        check(
          `  终局 ${bes[i]!.script} → 下一张终局 ${bes[i + 1]!.script}`,
          nx?.storyId === expect,
          `实际 ${nx?.storyId ?? '无'}`,
        )
      } else {
        check(
          `  终局 ${bes[i]!.script} 之后仍有下一话（接所属卡后继）`,
          nx !== null && nx !== undefined,
          '接空了',
        )
      }
    }
  }
}

/* 2. 推导连通：每张可读卡都要有下一条（除全书最后一话） */
console.log('\n[2] 全量推导连通性')
const noNext: string[] = []
for (const card of readableCards()) {
  if (findNextStory(topo, card.node.storyId!) === null) {
    noNext.push(card.label + ' ' + card.node.code + ' ' + card.node.script)
  }
}
check('只有全书最后一话没有下一话', noNext.length === 1, '缺口 ' + noNext.length + '：' + noNext.join(', '))
if (noNext.length === 1) console.log('     末话 =', noNext[0])

/* 3. 不成环：连推 200 步必须收敛，不能绕回自己 */
console.log('\n[3] 不成环')
let loop = ''
for (const card of readableCards()) {
  const seen = new Set<string>([card.node.storyId!])
  let cur = card.node.storyId!
  for (let i = 0; i < 200; i++) {
    const nx = findNextStory(topo, cur)
    if (nx === null) break
    if (seen.has(nx.storyId)) {
      loop = card.label + ' ' + card.node.script + ' → 绕回 ' + nx.storyId
      break
    }
    seen.add(nx.storyId)
    cur = nx.storyId
  }
  if (loop !== '') break
}
check('连推不成环', loop === '', loop)

/* 4. 落点抽查：第八章 15B 的下一话是终局《妈妈》，终局之后进第九章 */
console.log('\n[4] 落点抽查')
const ch8 = topo.chapters[8]
const b15 = ch8.nodes.find((n) => n.script === 'STm08_18_b')
if (b15 !== undefined) {
  const nx = locateMainlineStory(topo, b15.storyId!)
  console.log('     15B →', nx?.next?.storyId, nx?.next?.code, nx?.next?.title)
  check('第八章 15B 的下一话是终局《妈妈》', nx?.next?.storyId === 'STm08_19_b', String(nx?.next?.storyId))
  const after = locateMainlineStory(topo, 'STm08_19_b')
  console.log('     终局《妈妈》→', after?.next?.storyId, after?.next?.nextChapter ? '(下一章)' : '(同章)')
  check('终局之后跨到第九章', after?.next?.nextChapter === true, String(after?.next?.storyId))
}

console.log('\n' + (fail === 0 ? '主线下一话推导自检全部通过' : '自检失败项：' + fail))
process.exit(fail === 0 ? 0 : 1)
