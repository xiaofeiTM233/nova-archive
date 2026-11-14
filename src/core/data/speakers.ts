// src/core/data/speakers.ts
import type { SpeakersDoc } from './types'

/**
 * 说话人 id → 显示名（主角逐个覆盖成玩家当前取名）。
 *
 * 剧本里玩家行的 id 有两套：主角立绘 id（avg3_100 / avg3_101）与编辑器占位 id "1"，
 * 两者在游戏里都显示玩家昵称，所以都要覆盖；旁白 id "0" 的游戏名字本身就是空，
 * 保持空串（渲染层据此不画名牌）。
 */
export function speakerNames(
  doc: Readonly<SpeakersDoc> | undefined,
  playerName: string,
): Record<string, string> {
  const base = doc?.names ?? {}
  const ids = [...(doc?.player?.speakerIds ?? []), ...(doc?.player?.talkIds ?? [])]
  if (ids.length === 0) return base
  const out = { ...base }
  for (const id of ids) out[id] = playerName
  return out
}