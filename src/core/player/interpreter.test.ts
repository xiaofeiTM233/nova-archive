// 解释器不变量：选项组要弹出、选中后只走对应分支、picks 按「组+Begin 下标」记忆。
// 这里用 generic 方言（SetChoiceBegin，选项在 p[3]）构造最小命令流。
import { describe, expect, it } from 'vitest'

import { advance, createSnapshot, type PlayerContext, type PlayerSnapshot } from '@/core/player/interpreter'
import type { StoryCommand } from '@/core/data/types'

const ctx: PlayerContext = { speakers: {}, playerName: '魔王' }
const NO_SKIP = new Set<number>()

/** generic 选项组：4 列槽位（p[3]/[10]/[12]/[13]），每列是 [中文女, 中文男, 日文女, 日文男]。 */
function choiceBegin(group: string, titles: string[]): StoryCommand {
  const param: unknown[] = Array.from({ length: 14 }, () => '')
  param[0] = group
  // 四个选项占 p[3] 这一列的四个位置（列内是四个语言/性别变体）
  param[3] = titles.map((t) => t)
  return { cmd: 'SetChoiceBegin', param: param as StoryCommand['param'] }
}

// 文本槽位为 [2,6,7,8]（textVariantSlots），中文女版在 param[2]
function talk(text: string): StoryCommand {
  return { cmd: 'SetTalk', param: [9, 'avg1_112', text, 0, '', false, '', '', ''] as StoryCommand['param'] }
}

describe('interpreter 选项分支', () => {
  const commands: StoryCommand[] = [
    talk('开场'),
    choiceBegin('g1', ['选项甲', '选项乙']),
    { cmd: 'SetChoiceJumpTo', param: ['g1', '1'] },
    talk('走了甲'),
    { cmd: 'SetChoiceEnd', param: ['g1'] },
    { cmd: 'SetChoiceJumpTo', param: ['g1', '2'] },
    talk('走了乙'),
    { cmd: 'SetChoiceEnd', param: ['g1'] },
    talk('收束'),
  ]

  it('遇到选项组时停在 choice 事件上并给出选项标题', () => {
    const snap = createSnapshot()
    const first = advance(commands, NO_SKIP, ctx, snap)
    expect(first.events[0]?.kind).toBe('talk')

    const second = advance(commands, NO_SKIP, ctx, first.snap)
    expect(second.events[0]?.kind).toBe('choice')
    const ev = second.events[0]
    const titles =
      ev !== undefined && ev.kind === 'choice' && ev.choice !== undefined
        ? ev.choice.options.map((o) => o.title)
        : []
    expect(titles).toEqual(['选项甲', '选项乙'])
  })

  it('选第 1 项后只走第 1 个分支，不串到第 2 项', () => {
    // picks 是 0 基：选甲 = 0
    const snap: PlayerSnapshot = { idx: 2, picks: { 'g1@1': 0 }, finished: false }
    const r = advance(commands, NO_SKIP, ctx, snap)
    expect(r.events[0]?.kind).toBe('talk')
    const text = r.events[0]
    expect(text !== undefined && text.kind === 'talk' ? text.text : '').toBe('走了甲')
  })

  it('选第 2 项后走第 2 个分支', () => {
    const snap: PlayerSnapshot = { idx: 2, picks: { 'g1@1': 1 }, finished: false }
    const r = advance(commands, NO_SKIP, ctx, snap)
    const text = r.events[0]
    expect(text !== undefined && text.kind === 'talk' ? text.text : '').toBe('走了乙')
  })

  it('两个分支最终都汇合到收束台词', () => {
    const run = (pick: number): string[] => {
      const out: string[] = []
      let snap: PlayerSnapshot = { idx: 2, picks: { 'g1@1': pick }, finished: false }
      for (let i = 0; i < 10 && !snap.finished; i++) {
        const r = advance(commands, NO_SKIP, ctx, snap)
        for (const e of r.events) {
          if (e.kind === 'talk' && e.text !== undefined) out.push(e.text)
        }
        snap = r.snap
        if (out.length > 0 && out[out.length - 1] === '收束') break
      }
      return out
    }
    expect(run(0)).toEqual(['走了甲', '收束'])
    expect(run(1)).toEqual(['走了乙', '收束'])
  })

  it('同一 group id 出现在两处时按 Begin 下标区分，不共用选择', () => {
    const dup: StoryCommand[] = [
      choiceBegin('same', ['第一次甲', '第一次乙']),
      { cmd: 'SetChoiceJumpTo', param: ['same', '1'] },
      talk('A1'),
      { cmd: 'SetChoiceEnd', param: ['same'] },
      choiceBegin('same', ['第二次甲', '第二次乙']),
      { cmd: 'SetChoiceJumpTo', param: ['same', '1'] },
      talk('B1'),
      { cmd: 'SetChoiceEnd', param: ['same'] },
    ]
    // 只记了第一组的选择，第二组应当仍然弹面板而不是沿用
    const snap: PlayerSnapshot = { idx: 0, picks: { 'same@0': 0 }, finished: false }
    const r = advance(dup, NO_SKIP, ctx, snap)
    const kinds = r.events.map((e) => e.kind)
    expect(kinds).not.toContain('choice')
  })
})
