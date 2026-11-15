import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { SexWordsDoc } from '@/core/data/types'
import { DEFAULT_TEXT_PREFS, type TextPrefs } from '@/core/parse/text-rules'

/** 玩家没取名时的主角显示名（游戏里主角默认就叫这个）。 */
export const DEFAULT_PLAYER_NAME = '魔王'

/** 主角显示名：取过名用玩家的，没取过回兜底名。 */
export function usePlayerName(): string {
  return useReaderStore((s) => (s.playerName !== '' ? s.playerName : DEFAULT_PLAYER_NAME))
}

/** 台词变体偏好：文本语言 × 语音语言 × 主角性别，交给 text-rules 的回退表取词。 */
export function useTextPrefs(): TextPrefs {
  const textLang = useReaderStore((s) => s.textLang)
  const voiceLang = useReaderStore((s) => s.voiceLang)
  const playerGender = useReaderStore((s) => s.playerGender)
  return useMemo(
    () => ({ textLang, voiceLang, male: playerGender === 'male' }),
    [textLang, voiceLang, playerGender],
  )
}

export interface ReaderProgress {
  /** 全文模式 = 滚动位置；播放模式 = 最后一个事件的命令 idx */
  idx: number
  picks: Record<string, number>
  updatedAt: number
  /** 缺省视为全文模式（旧数据兼容） */
  mode?: 'full' | 'play'
}

/** 主角性别（决定 ==SEXn== 代词取词：女=她/姐姐，男=他/哥哥）。 */
export type PlayerGender = 'female' | 'male'

/** 文本语言（游戏文本表语言：中文 / 日文）。 */
export type TextLang = TextPrefs['textLang']

/** 语音语言（字幕随哪一版配音走：中文配音 / 日语配音）。 */
export type VoiceLang = TextPrefs['voiceLang']

interface ReaderStore {
  speed: number
  autoDelay: number
  playerName: string
  /** 是否让魔术字 <size=N> 改变字号 */
  honorSize: boolean
  /** 是否移除换行（==RT== / <br> 连接为整段） */
  stripBreaks: boolean
  /** 主角性别（==SEXn== 代词取词；在设置页选择） */
  playerGender: PlayerGender
  /** 文本语言（决定台词取哪一版译文） */
  textLang: TextLang
  /** 语音语言（决定字幕跟哪一版配音） */
  voiceLang: VoiceLang
  /** ==SEXn== 代词表（连接数据源后注入；词表来自数据包 AvgUIText.SEX） */
  sexWords: SexWordsDoc['words']
  progress: Record<string, ReaderProgress>
  setSpeed: (s: number) => void
  setAutoDelay: (d: number) => void
  setPlayerName: (n: string) => void
  setHonorSize: (v: boolean) => void
  setStripBreaks: (v: boolean) => void
  setPlayerGender: (g: PlayerGender) => void
  setTextLang: (l: TextLang) => void
  setVoiceLang: (l: VoiceLang) => void
  setSexWords: (w: SexWordsDoc['words']) => void
  saveProgress: (storyId: string, p: ReaderProgress) => void
  clearProgress: (storyId: string) => void
}

export const useReaderStore = create<ReaderStore>()(
  persist(
    (set) => ({
      speed: 1,
      autoDelay: 1200,
      playerName: '',
      honorSize: true,
      stripBreaks: false,
      playerGender: 'female',
      // 与游戏 CN 客户端默认一致（文本中文 / 语音日语），先单列再走偏好解析
      textLang: DEFAULT_TEXT_PREFS.textLang,
      voiceLang: DEFAULT_TEXT_PREFS.voiceLang,
      sexWords: {},
      progress: {},
      setSpeed: (speed) => set({ speed }),
      setAutoDelay: (autoDelay) => set({ autoDelay }),
      setPlayerName: (playerName) => set({ playerName }),
      setHonorSize: (honorSize) => set({ honorSize }),
      setStripBreaks: (stripBreaks) => set({ stripBreaks }),
      setPlayerGender: (playerGender) => set({ playerGender }),
      setTextLang: (textLang) => set({ textLang }),
      setVoiceLang: (voiceLang) => set({ voiceLang }),
      setSexWords: (sexWords) => set({ sexWords }),
      saveProgress: (storyId, p) =>
        set((s) => ({ progress: { ...s.progress, [storyId]: p } })),
      clearProgress: (storyId) =>
        set((s) => {
          const progress = { ...s.progress }
          delete progress[storyId]
          return { progress }
        }),
    }),
    { name: 'nova-reader' },
  ),
)
