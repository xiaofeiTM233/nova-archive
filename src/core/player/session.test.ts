// src/core/player/session.test.ts
import { describe, expect, it } from 'vitest'

import { pickKey, type PlayerContext } from '@/core/player/interpreter'
import {
  createSession,
  sessionPick,
  sessionSeek,
  sessionStep,
  type PlaybackSession,
} from '@/core/player/session'
import type { StoryCommand } from '@/core/data/types'

const ctx: PlayerContext = { speakers: {}, playerName: '魔王' }
const NO_SKIP = new Set<number>()

function talk(text: string): StoryCommand {
  return { cmd: 'SetTalk', param: [9, 'avg1_112', text, 0, '', false, '', '', ''] as StoryCommand['param'] }
}

/** generic 选项组：选项标题在 param[3]。 */
function choiceBegin(group: string, titles: string[]): StoryCommand {
  const param: unknown[] = Array.from({ length: 14 }, () => '')
  param[0] = group
  param[3] = titles
  return { cmd: 'SetChoiceBegin', param: param as StoryCommand['param'] }
}

const commands: StoryCommand[] = [
  talk('第一句'),
  choiceBegin('g1', ['甲', '乙']),
  { cmd: 'SetChoiceJumpTo', param: ['g1', '1'] },
  talk('甲的台词'),
  { cmd: 'SetChoiceEnd', param: ['g1'] },
  { cmd: 'SetChoiceJumpTo', param: ['g1', '2'] },
  talk('乙的台词'),
  { cmd: 'SetChoiceEnd', param: ['g1'] },
  talk('收束'),
]

/** 逐条推进到结束，返回完整历史（遇到选项按 order 依次选择）。 */
function playThrough(order: number[]): PlaybackSession {
  let s = createSession()
  let guard = 0
  while (!s.finished && guard < 50) {
    guard += 1
    s =
      s.pendingChoice !== null
        ? sessionPick(commands, NO_SKIP, ctx, s, order.shift() ?? 0)
        : sessionStep(commands, NO_SKIP, ctx, s)
  }
  return s
}

function texts(session: PlaybackSession): string[] {
  return session.history.map((ev) => ev.text ?? ev.kind)
}

// 重放时 picks 齐全，选项组会被直接跳过、不产生事件；结束标记也不在历史里
function spoken(session: PlaybackSession): string[] {
  return session.history.filter((ev) => ev.kind === 'talk').map((ev) => ev.text ?? '')
}

describe('播放会话 seek', () => {
  it('选甲与选乙走出不同分支', () => {
    expect(texts(playThrough([0]))).toEqual(['第一句', 'choice', '甲的台词', '收束', 'end'])
    expect(texts(playThrough([1]))).toEqual(['第一句', 'choice', '乙的台词', '收束', 'end'])
  })

  it('带 picks 的 seek 重放结果与逐条播放一致', () => {
    const played = playThrough([1])
    const picks = played.snap.picks
    const lastIdx = played.history[played.history.length - 1]?.idx ?? 0
    const sought = sessionSeek(commands, NO_SKIP, ctx, lastIdx, picks)
    expect(spoken(sought)).toEqual(spoken(played))
  })

  it('不带 picks 的 seek 停在选项上等待选择', () => {
    const sought = sessionSeek(commands, NO_SKIP, ctx, 9999)
    expect(sought.pendingChoice).not.toBeNull()
    expect(sought.pendingChoice?.choice.groupId).toBe('g1')
  })

  it('选项记忆键带 Begin 下标，同篇同组名不会串台', () => {
    const dup: StoryCommand[] = [
      choiceBegin('1', ['甲', '乙']),
      { cmd: 'SetChoiceJumpTo', param: ['1', '1'] },
      talk('第一组甲'),
      { cmd: 'SetChoiceEnd', param: ['1'] },
      choiceBegin('1', ['丙', '丁']),
      { cmd: 'SetChoiceJumpTo', param: ['1', '1'] },
      talk('第二组丙'),
      { cmd: 'SetChoiceEnd', param: ['1'] },
    ]
    // 两组都叫 "1"，但键必须不同
    expect(pickKey('1', 0)).not.toBe(pickKey('1', 4))
    let s = createSession()
    s = sessionStep(dup, NO_SKIP, ctx, s)
    expect(s.pendingChoice).not.toBeNull()
    s = sessionPick(dup, NO_SKIP, ctx, s, 0)
    s = sessionStep(dup, NO_SKIP, ctx, s)
    // 第二个同名组仍要弹出，不能沿用第一次的选择
    expect(s.pendingChoice).not.toBeNull()
  })
})
