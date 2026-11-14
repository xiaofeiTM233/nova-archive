import { useEffect } from 'react'

import { applyMiSansMirror } from '@/core/fonts/misans'
import { useFontStore } from '@/core/store/font-store'

/**
 * 启动时把 MiSans 的 `<link>` 挂上，并在设置页切换镜像源后立即重挂。
 *
 * 放在 React 树里而不是 `main.tsx` 顶层，是为了跟着 store 的持久化恢复走：
 * zustand 的 `persist` 在创建时同步读 localStorage，所以首次 effect 拿到的
 * 就是用户上次选的镜像，不会先按默认值插一遍再换。
 */
export function FontAutoLoader() {
  const miSansMirror = useFontStore((s) => s.miSansMirror)

  useEffect(() => {
    applyMiSansMirror(miSansMirror)
  }, [miSansMirror])

  return null
}
