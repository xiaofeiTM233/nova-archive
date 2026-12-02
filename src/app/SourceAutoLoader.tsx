import { useEffect } from 'react'

import { LOCAL_PREFIX, restoreLocalDirectory } from '@/core/data/sources'
import { BUILTIN_PREFIX, useDataSourceStore } from '@/core/store/data-source-store'

/**
 * 启动时自动恢复上次使用的数据源。
 *
 * 优先级：内置源（按 id）> 本地目录（按持久化 id）> 远程源（按 url）。
 * 内置源若被改过地址，从 `builtinOverrides` 取；本地目录权限失效时静默留给设置页处理。
 */
export function SourceAutoLoader() {
  const lastActive = useDataSourceStore((s) => s.lastActive)
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const activateRemote = useDataSourceStore((s) => s.activateRemote)
  const activateBuiltin = useDataSourceStore((s) => s.activateBuiltin)
  const activateLocal = useDataSourceStore((s) => s.activateLocal)

  useEffect(() => {
    if (activeSource !== null || lastActive === null) return
    let cancelled = false
    const restore = async (): Promise<void> => {
      if (lastActive.startsWith(BUILTIN_PREFIX)) {
        await activateBuiltin(lastActive.slice(BUILTIN_PREFIX.length))
        return
      }
      if (lastActive.startsWith(LOCAL_PREFIX)) {
        const source = await restoreLocalDirectory(lastActive)
        if (source !== null && !cancelled) await activateLocal(source)
        return
      }
      await activateRemote(lastActive)
    }
    // 失败静默：错误已写入 store，各页面会渲染具体原因；这里不能留未处理的 rejection
    void restore().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [lastActive, activeSource, activateRemote, activateBuiltin, activateLocal])

  return null
}
