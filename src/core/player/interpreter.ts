/**
 * 播放解释器：按游戏语义走命令流。
 * - 选项：遇到 Begin 时若该组已有「玩家选择」则自动跳到对应分支，否则停下等待选择；
 * - 走到其它分支的 JumpTo 时跳到同组 End 之后（实现「只播所选分支」）；
 * - 嵌套选项天然成立（按「作用域键」记忆选择，见下）。
 *
 * ⚠️ 选项记忆不能用 groupId 当键：**同一篇剧本里 group id 会重复**。
 * 例如 `pm10301.json` 的 10 个话题里，话题 01/03/04/05/07/09/10 的选项组
 * 全都叫 `"1"`（`SetPhoneMsgChoiceBegin ["1", ...]` 出现 7 次）。
 * 若只按 `"1"` 记选择，那么在话题 01 选了第 2 项之后，后面每个同 id 的
 * 选项组都会「自动沿用」这个选择而不弹面板 —— 实测整篇 9 个选项组只弹出 2 次。
 * 因此键改成 `groupId + '@' + Begin 命令下标`（pickKey），把作用域钉在具体位置。
 */
import { DEFAULT_TEXT_PREFS, plainText, resolveVariantText, type TextPrefs } from '../parse/text-rules'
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
  choice?: {
    kind: ForkKind
    groupId: string
    /** 该组 Begin 命令在命令流中的下标 —— 与 groupId 一起构成作用域键（见 pickKey） */
    beginIdx: number
    prompt: string
    options: ChoiceOption[]
  }
}

export interface PlayerSnapshot {
  idx: number
  picks: Record<string, number>
  finished: boolean
}

export interface PlayerContext {
  speakers: Record<string, string>
  playerName: string
  /** 台词变体偏好；缺省按游戏默认（中文文本 + 日语配音 + 女主） */
  textPrefs?: TextPrefs
}

function jumpCmd(kind: ForkKind): string {
  const mid = kind === 'generic' ? '' : kind === 'major' ? 'Major' : kind === 'personality' ? 'Personality' : 'PhoneMsg'
  return 'Set' + mid + 'ChoiceJumpTo'
}

function beginCmd(kind: ForkKind): string {
  // Begin 命令名不统一：major/personality 没有 Begin 后缀，generic/phone 有 ——
  // 直接反查 FORK_DEFS，避免手写前缀拼错。
  return Object.keys(FORK_DEFS).find((k) => FORK_DEFS[k] === kind) ?? ''
}

function endCmd(kind: ForkKind): string {
  const mid = kind === 'generic' ? '' : kind === 'major' ? 'Major' : kind === 'personality' ? 'Personality' : 'PhoneMsg'
  return 'Set' + mid + 'ChoiceEnd'
}

/**
 * 选项记忆键 = groupId + Begin 命令下标。
 * 同篇内 group id 会重复（见文件头注释），只靠 groupId 会把多个选项组
 * 混成一组，导致后面的组直接沿用前面的选择、不弹面板。
 */
export function pickKey(group: string, beginIdx: number): string {
  return group + '@' + String(beginIdx)
}

/** 从 `atOrBefore` 往回找「本作用域的 Begin」—— JumpTo/End 都靠它定位所属选项组。 */
function findBegin(commands: StoryCommand[], atOrBefore: number, kind: ForkKind, group: string): number {
  const cmd = beginCmd(kind)
  for (let i = Math.min(atOrBefore, commands.length - 1); i >= 0; i--) {
    const c = commands[i]
    if (c.cmd === cmd && String(c.param[0] ?? '') === group) return i
  }
  return -1
}

/**
 * 找「某选项组的第 pickNo 个选项」对应的分支跳转命令。
 *
 * ⚠️ `pickNo` 是 **1 基**，因为命令 `SetXxxChoiceJumpTo` 的 `param[1]` 从 1 开始数
 * （实测 597 篇剧本，每组 JumpTo 的序号集合恒为 1..N）。而 UI 里的选项下标与
 * `snapshot.picks` 存的值都是 **0 基**，调用方必须 `+1` 再传进来。
 *
 * 曾漏掉这一步换算，后果正好对应用户报的两个症状：
 *  - 选第 1 项 → pick=0，匹配不到任何 JumpTo（序号从 1 起）→ 落到组 End 之后
 *    → 「选第一个就直接结束了」；
 *  - 选第 2/3 项 → pick=1/2 命中的是第 1/2 个选项的分支
 *    → 「选第二个后面跟着第一个的消息」。
 */
function findJump(commands: StoryCommand[], from: number, kind: ForkKind, group: string, pickNo: number): number {
  const cmd = jumpCmd(kind)
  for (let i = from; i < commands.length; i++) {
    const c = commands[i]
    if (c.cmd === cmd && String(c.param[0] ?? '') === group && Number(c.param[1]) === pickNo) return i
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

/** 取该命令在当前变体偏好下的台词（中/日 × 女/男 四套槽位里按回退表挑一套）。 */
function firstText(c: StoryCommand, prefs: TextPrefs): string {
  return plainText(resolveVariantText(c.param, c.cmd, prefs))
}

function nameOf(ctx: PlayerContext, id: unknown): string {
  const key = typeof id === 'string' ? id : ''
  return ctx.speakers[key] ?? key
}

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
      const picked = snap.picks[pickKey(group, idx)]
      if (picked === undefined) {
        const r = forkOptions(kind, c.param, ctx.textPrefs ?? DEFAULT_TEXT_PREFS)
        const options = r.options.filter((o) => o.title !== '')
        if (options.length === 0) {
          idx++
          continue
        }
        const choice = { kind, groupId: group, beginIdx: idx, prompt: r.prompt, options }
        return {
          snap: stop({ kind: 'choice', idx, choice }, idx + 1),
          events: [{ kind: 'choice', idx, choice }],
        }
      }
      const j = findJump(commands, idx + 1, kind, group, picked + 1)
      idx = j >= 0 ? j + 1 : findEnd(commands, idx + 1, kind, group) + 1
      continue
    }
    if (c.cmd.endsWith('ChoiceJumpTo')) {
      const group = String(c.param[0] ?? '')
      const k = (Object.keys(FORK_DEFS) as string[]).find((key) => jumpCmd(FORK_DEFS[key]) === c.cmd)
      const jumpKind = k ? FORK_DEFS[k] : 'generic'
      const beginIdx = findBegin(commands, idx, jumpKind, group)
      const picked = beginIdx >= 0 ? snap.picks[pickKey(group, beginIdx)] : undefined
      // 命令侧序号 1 基、picks 存的是 0 基 → 比较前要 +1
      if (picked !== undefined && Number(c.param[1]) !== picked + 1) {
        idx = findEnd(commands, idx + 1, jumpKind, group) + 1
        continue
      }
      idx++
      continue
    }
    if (c.cmd.endsWith('ChoiceEnd')) {
      idx++
      continue
    }
    if (c.cmd === 'SetTalk' || c.cmd === 'SetPhoneMsg') {
      if (c.param.length < 3 || skip.has(idx)) {
        idx++
        continue
      }
      const text = firstText(c, ctx.textPrefs ?? DEFAULT_TEXT_PREFS)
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
      const text = firstText(c, ctx.textPrefs ?? DEFAULT_TEXT_PREFS)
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

/**
 * 记录玩家选择并跳到对应分支（在该组无对应 JumpTo 时落到组 End）。
 * `beginIdx` 为该组 Begin 命令下标（来自 choice 事件），与 groupId 一同定位作用域；
 * `optionIndex` 为 **0 基** UI 下标；写进 `picks` 也是 0 基，找 JumpTo 时 +1。
 */
export function choose(
  commands: StoryCommand[],
  snap: PlayerSnapshot,
  groupId: string,
  beginIdx: number,
  optionIndex: number,
): PlayerSnapshot {
  const picks = { ...snap.picks, [pickKey(groupId, beginIdx)]: optionIndex }
  const head = commands[beginIdx]
  const kind = head !== undefined ? FORK_DEFS[head.cmd] : undefined
  // 组已不存在（剧本被替换 / 进度来自另一篇）：退回原位置，不要跳到数组外
  if (kind === undefined || String(head.param[0] ?? '') !== groupId) {
    return { ...snap, picks, finished: false }
  }
  const j = findJump(commands, beginIdx + 1, kind, groupId, optionIndex + 1)
  const idx = j >= 0 ? j + 1 : findEnd(commands, beginIdx + 1, kind, groupId) + 1
  return { idx, picks, finished: false }
}
