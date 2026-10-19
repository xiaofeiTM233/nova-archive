import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import {
  DEFAULT_MISANS_MIRROR,
  isMiSansMirror,
  type MiSansMirror,
} from '@/core/fonts/mirrors'

interface FontStore {
  /** MiSans 网页字体的镜像源（设置页下拉框切换，立即生效） */
  miSansMirror: MiSansMirror
  setMiSansMirror: (m: MiSansMirror) => void
}

export const useFontStore = create<FontStore>()(
  persist(
    (set) => ({
      miSansMirror: DEFAULT_MISANS_MIRROR,
      setMiSansMirror: (miSansMirror) => set({ miSansMirror }),
    }),
    {
      name: 'nova-font',
      // localStorage 里可能是旧版本或被手改的值，读回来先校验，认不出就回默认
      merge: (persisted, current) => {
        const raw = (persisted as { miSansMirror?: unknown } | undefined)?.miSansMirror
        return {
          ...current,
          miSansMirror: typeof raw === 'string' && isMiSansMirror(raw) ? raw : DEFAULT_MISANS_MIRROR,
        }
      },
    },
  ),
)
