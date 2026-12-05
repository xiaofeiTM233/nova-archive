import { useEffect } from 'react'

import { DEFAULT_BUILTIN_SOURCE } from '@/core/data/sources/builtin'
import { LOCAL_PREFIX, restoreLocalDirectory } from '@/core/data/sources'
import { BUILTIN_PREFIX, useDataSourceStore } from '@/core/store/data-source-store'

/**
 * 启动时自动恢复上次使用的数据源。
 *
 * 优先级：上次连接的内置源（按 id）> 本地目录（按持久化 id）> 远程源（按 url）；
 * 从未连接过时连默认内置源。内置源若被改过地址，从 `builtinOverrides` 取；
 * 本地目录权限失效时静默留给设置页处理。
 */
export function SourceAutoLoader() {
  const lastActive = useDataSourceStore((s) => s.lastActive)
  const autoConnect = useDataSourceStore((s) => s.autoConnect)
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const activateRemote = useDataSourceStore((s) => s.activateRemote)
  const activateBuiltin = useDataSourceStore((s) => s.activateBuiltin)
  const activateLocal = useDataSourceStore((s) => s.activateLocal)

  useEffect(() => {
    if (activeSource !== null) return
    let cancelled = false
    const restore = async (): Promise<void> => {
      if (lastActive === null) {
        // 用户主动断开过就不代他做选择；否则默认源失败后下次启动仍会自动重试
        if (!autoConnect || DEFAULT_BUILTIN_SOURCE === undefined) return
        await activateBuiltin(DEFAULT_BUILTIN_SOURCE.id)
        return
      }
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
  }, [lastActive, autoConnect, activeSource, activateRemote, activateBuiltin, activateLocal])

  return null
}
