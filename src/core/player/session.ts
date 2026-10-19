/**
 * 播放会话 —— 在解释器（interpreter）之上维护「已播事件历史 + 快照 + 待选项」。
 * 阅读器播放模式与心链聊天流共用；全部操作返回新会话（不可变，直接进 React state）。
 *
 * - step：推进一个停点事件（talk/scene/wave/choice/end）；
 * - pick：在待选项上做出选择（choose → 跳分支 → 立即推进第一条分支内容）；
 * - seek：从零重放重建历史到目标事件 idx（advance 确定性重放，用于进度恢复/回退）。
 */
import {
  advance,
  choose,
  type PlayerContext,
  type PlayerEvent,
  type PlayerSnapshot,
} from './interpreter'
import type { StoryCommand } from '../data/types'

/** interpreter.PlayerEvent 为单一 interface（非判别联合），choice 载荷单独收窄。 */
export type ChoiceEvent = PlayerEvent & { kind: 'choice'; choice: NonNullable<PlayerEvent['choice']> }

export interface PlaybackSession {
  history: PlayerEvent[]
  snap: PlayerSnapshot
  /** 非 null 表示停在选项上等待玩家选择 */
  pendingChoice: ChoiceEvent | null
  finished: boolean
}

export function createSession(picks: Record<string, number> = {}): PlaybackSession {
  return {
    history: [],
    snap: { idx: 0, picks: { ...picks }, finished: false },
    pendingChoice: null,
    finished: false,
  }
}

function withEvent(session: PlaybackSession, ev: PlayerEvent, snap: PlayerSnapshot): PlaybackSession {
  return {
    history: [...session.history, ev],
    snap,
    pendingChoice: ev.kind === 'choice' ? (ev as ChoiceEvent) : null,
    finished: ev.kind === 'end' || snap.finished,
  }
}

/** 推进一个停点事件（停在选项上或已结束时原样返回）。 */
export function sessionStep(
  commands: StoryCommand[],
  skip: Set<number>,
  ctx: PlayerContext,
  session: PlaybackSession,
): PlaybackSession {
  if (session.pendingChoice !== null || session.finished) return session
  const r = advance(commands, skip, ctx, session.snap)
  return withEvent(session, r.events[0], r.snap)
}

/** 在待选项上做出选择：记录 pick → 跳对应分支 → 立即推进第一条内容。 */
export function sessionPick(
  commands: StoryCommand[],
  skip: Set<number>,
  ctx: PlayerContext,
  session: PlaybackSession,
  optionIndex: number,
): PlaybackSession {
  if (session.pendingChoice === null) return session
  const { groupId, beginIdx } = session.pendingChoice.choice
  const picked = choose(commands, session.snap, groupId, beginIdx, optionIndex)
  return sessionStep(commands, skip, ctx, {
    ...session,
    snap: picked,
    pendingChoice: null,
  })
}

/**
 * 从零确定性重放，重建历史到「idx === targetIdx 的停点事件」（含）。
 * 用于进度恢复与回退一句；picks 缺失的选项点会停为待选项（与真实播放一致）。
 */
export function sessionSeek(
  commands: StoryCommand[],
  skip: Set<number>,
  ctx: PlayerContext,
  targetIdx: number,
  picks: Record<string, number> = {},
): PlaybackSession {
  let snap: PlayerSnapshot = { idx: 0, picks: { ...picks }, finished: false }
  const history: PlayerEvent[] = []
  for (;;) {
    if (snap.finished) break
    const r = advance(commands, skip, ctx, snap)
    snap = r.snap
    const ev = r.events[0]
    if (ev.kind === 'end') break
    if (ev.kind === 'choice') {
      // picks 齐全时 advance 会自动跳过选项不产生事件；出现即视为目标停点
      history.push(ev)
      return { history, snap: r.snap, pendingChoice: ev as ChoiceEvent, finished: false }
    }
    if (ev.idx > targetIdx) {
      // 目标点不是停点命令（进度数据异常防御）：回退该事件，停在它之前
      snap = { idx: ev.idx, picks: snap.picks, finished: false }
      break
    }
    history.push(ev)
    if (ev.idx === targetIdx) {
      return { history, snap: r.snap, pendingChoice: null, finished: false }
    }
  }
  return { history, snap, pendingChoice: null, finished: snap.finished }
}
