import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface ReaderProgress {
  idx: number
  picks: Record<string, number>
  updatedAt: number
}

interface ReaderStore {
  speed: number
  autoDelay: number
  playerName: string
  /** 是否让魔术字 <size=N> 改变字号 */
  honorSize: boolean
  /** 是否移除换行（==RT== / <br> 连接为整段） */
  stripBreaks: boolean
  progress: Record<string, ReaderProgress>
  setSpeed: (s: number) => void
  setAutoDelay: (d: number) => void
  setPlayerName: (n: string) => void
  setHonorSize: (v: boolean) => void
  setStripBreaks: (v: boolean) => void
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
      progress: {},
      setSpeed: (speed) => set({ speed }),
      setAutoDelay: (autoDelay) => set({ autoDelay }),
      setPlayerName: (playerName) => set({ playerName }),
      setHonorSize: (honorSize) => set({ honorSize }),
      setStripBreaks: (stripBreaks) => set({ stripBreaks }),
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
