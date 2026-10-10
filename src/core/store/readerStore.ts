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
  progress: Record<string, ReaderProgress>
  setSpeed: (s: number) => void
  setAutoDelay: (d: number) => void
  setPlayerName: (n: string) => void
  saveProgress: (storyId: string, p: ReaderProgress) => void
  clearProgress: (storyId: string) => void
}

export const useReaderStore = create<ReaderStore>()(
  persist(
    (set) => ({
      speed: 1,
      autoDelay: 1200,
      playerName: '',
      progress: {},
      setSpeed: (speed) => set({ speed }),
      setAutoDelay: (autoDelay) => set({ autoDelay }),
      setPlayerName: (playerName) => set({ playerName }),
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
