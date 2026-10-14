/**
 * 播放解释器：按游戏语义走命令流。
 * - 选项：遇到 Begin 时若该组已有「玩家选择」则自动跳到对应分支，否则停下等待选择；
 * - 走到其它分支的 JumpTo 时跳到同组 End 之后（实现「只播所选分支」）；
 * - 嵌套选项天然成立（按组 id 记忆选择）。
 */
import { plainText } from '../parse/text-rules'
import type { StoryCommand } from '../data/types'
import { FORK_DEFS, forkOptions, type ChoiceOption, type ForkKind } from '../passes/forks'

export interface PlayerEvent {
  kind: 'talk' | 'scene' | 'wave' | 'choice' | 'end'
  idx: number
  speaker?: string
  speakerId?: string
  text?: string
  thought?: boolean
  sticker?: string
  channel?: 'talk' | 'msg' | 'bubble'
  scene?: { time: string; date: string; place: string }
  waveNo?: string
  choice?: { kind: ForkKind; groupId: string; prompt: string; options: ChoiceOption[] }
}

export interface PlayerSnapshot {
  idx: number
  picks: Record<string, number>
  finished: boolean
}

export interface PlayerContext {
  speakers: Record<string, string>
  playerName: string
}

function jumpCmd(kind: ForkKind): string {
  const mid = kind === 'generic' ? '' : kind === 'major' ? 'Major' : kind === 'personality' ? 'Personality' : 'PhoneMsg'
  return 'Set' + mid + 'ChoiceJumpTo'
}

function endCmd(kind: ForkKind): string {
  const mid = kind === 'generic' ? '' : kind === 'major' ? 'Major' : kind === 'personality' ? 'Personality' : 'PhoneMsg'
  return 'Set' + mid + 'ChoiceEnd'
}

// __INT2__
function findJump(commands: StoryCommand[], from: number, kind: ForkKind, group: string, pick: number): number {
  const cmd = jumpCmd(kind)
  for (let i = from; i < commands.length; i++) {
    const c = commands[i]
    if (c.cmd === cmd && String(c.param[0] ?? '') === group && Number(c.param[1]) === pick) return i
  }
  return -1
}

function findEnd(commands: StoryCommand[], from: number, kind: ForkKind, group: string): number {
  const cmd = endCmd(kind)
  for (let i = from; i < commands.length; i++) {
    const c = commands[i]
    if (c.cmd === cmd && String(c.param[0] ?? '') === group) return i
  }
  return commands.length
}

function isResourceName(s: string): boolean {
  return s.length >= 3 && /^[A-Za-z][A-Za-z0-9_]*(\/[A-Za-z0-9_]+)*$/.test(s)
}

function firstText(c: StoryCommand): string {
  const idx = c.cmd === 'SetBubble' ? [2, 5, 8, 9] : [2, 6, 7, 8]
  for (const i of idx) {
    const v = c.param[i]
    if (typeof v === 'string' && v !== '') return plainText(v)
  }
  return ''
}

function nameOf(ctx: PlayerContext, id: unknown): string {
  const key = typeof id === 'string' ? id : ''
  return ctx.speakers[key] ?? key
}

// __INT3__
export function createSnapshot(): PlayerSnapshot {
  return { idx: 0, picks: {}, finished: false }
}

/** 从快照处推进到下一个「停点」，返回停点事件（通常 1 个）。 */
export function advance(
  commands: StoryCommand[],
  skip: Set<number>,
  ctx: PlayerContext,
  snap: PlayerSnapshot,
): { snap: PlayerSnapshot; events: PlayerEvent[] } {
  let idx = snap.idx
  const stop = (_e: PlayerEvent, nextIdx: number): PlayerSnapshot => {
    return { idx: nextIdx, picks: { ...snap.picks }, finished: false }
  }
  while (idx < commands.length) {
    const c = commands[idx]
    const kind = FORK_DEFS[c.cmd]
    if (kind) {
      const group = String(c.param[0] ?? '')
      const picked = snap.picks[group]
      if (picked === undefined) {
        const r = forkOptions(kind, c.param)
        const options = r.options.filter((o) => o.title !== '')
        if (options.length === 0) {
          idx++
          continue
        }
        return {
          snap: stop({ kind: 'choice', idx, choice: { kind, groupId: group, prompt: r.prompt, options } }, idx + 1),
          events: [{ kind: 'choice', idx, choice: { kind, groupId: group, prompt: r.prompt, options } }],
        }
      }
      const j = findJump(commands, idx + 1, kind, group, picked)
      idx = j >= 0 ? j + 1 : findEnd(commands, idx + 1, kind, group) + 1
      continue
    }
    if (c.cmd.endsWith('ChoiceJumpTo')) {
      const group = String(c.param[0] ?? '')
      const picked = snap.picks[group]
      if (picked !== undefined && Number(c.param[1]) !== picked) {
        const k = (Object.keys(FORK_DEFS) as string[]).find((k) => jumpCmd(FORK_DEFS[k]) === c.cmd)
        idx = findEnd(commands, idx + 1, k ? FORK_DEFS[k] : 'generic', group) + 1
        continue
      }
      idx++
      continue
    }
    if (c.cmd.endsWith('ChoiceEnd')) {
      idx++
      continue
    }
// __INT4__
    if (c.cmd === 'SetTalk' || c.cmd === 'SetPhoneMsg') {
      if (c.param.length < 3 || skip.has(idx)) {
        idx++
        continue
      }
      const text = firstText(c)
      if (text === '') {
        idx++
        continue
      }
      const talkType = String(c.param[0] ?? '0')
      // SetPhoneMsg 的资源名文本 = 表情/图片贴纸（emoji_xxx / pic_xxx）
      const sticker = c.cmd === 'SetPhoneMsg' && isResourceName(text) ? text : undefined
      if (c.cmd === 'SetTalk' && isResourceName(text)) {
        idx++
        continue
      }
      const speakerId = typeof c.param[1] === 'string' ? c.param[1] : ''
      const full = text.replaceAll('==PLAYER_NAME==', ctx.playerName)
      const ev: PlayerEvent = {
        kind: 'talk',
        idx,
        speakerId,
        speaker: nameOf(ctx, speakerId),
        text: full,
        thought: talkType === '2' && c.cmd === 'SetTalk',
        sticker,
        channel: c.cmd === 'SetPhoneMsg' ? 'msg' : 'talk',
      }
      return { snap: stop(ev, idx + 1), events: [ev] }
    }
    if (c.cmd === 'SetBubble') {
      if (c.param.length < 3 || skip.has(idx)) {
        idx++
        continue
      }
      const text = firstText(c)
      if (text === '' || isResourceName(text)) {
        idx++
        continue
      }
      const speakerId = typeof c.param[0] === 'string' ? c.param[0] : ''
      const ev: PlayerEvent = {
        kind: 'talk', idx, speakerId, speaker: nameOf(ctx, speakerId),
        text: text.replaceAll('==PLAYER_NAME==', ctx.playerName),
        thought: false, channel: 'bubble',
      }
      return { snap: stop(ev, idx + 1), events: [ev] }
    }
    if (c.cmd === 'SetSceneHeading') {
      const s = [...c.param, '', '', '', '', ''].slice(0, 5).map((v) => (typeof v === 'string' ? plainText(v) : ''))
      const scene = { time: s[0], date: [s[1], s[2]].filter(Boolean).join(' '), place: [s[3], s[4]].filter(Boolean).join(' ') }
      const ev: PlayerEvent = { kind: 'scene', idx, scene }
      return { snap: stop(ev, idx + 1), events: [ev] }
    }
// __INT5__
    if (c.cmd === 'SetGroupId') {
      const ev: PlayerEvent = { kind: 'wave', idx, waveNo: String(c.param[0] ?? '') }
      return { snap: stop(ev, idx + 1), events: [ev] }
    }
    if (c.cmd === 'SetEnd') {
      const ev: PlayerEvent = { kind: 'end', idx }
      return { snap: { idx: commands.length, picks: { ...snap.picks }, finished: true }, events: [ev] }
    }
    idx++
  }
  const ev: PlayerEvent = { kind: 'end', idx }
  return { snap: { idx, picks: { ...snap.picks }, finished: true }, events: [ev] }
}

/** 记录玩家选择并跳到对应分支（在该组无对应 JumpTo 时落到组 End）。 */
export function choose(
  commands: StoryCommand[],
  snap: PlayerSnapshot,
  groupId: string,
  optionIndex: number,
): PlayerSnapshot {
  const picks = { ...snap.picks, [groupId]: optionIndex }
  let start = 0
  for (let i = 0; i < commands.length; i++) {
    const c = commands[i]
    if (FORK_DEFS[c.cmd] !== undefined && String(c.param[0] ?? '') === groupId) {
      start = i
      break
    }
  }
  const kind = FORK_DEFS[commands[start].cmd]
  const j = findJump(commands, start + 1, kind, groupId, optionIndex)
  const idx = j >= 0 ? j + 1 : findEnd(commands, start + 1, kind, groupId) + 1
  return { idx, picks, finished: false }
}
