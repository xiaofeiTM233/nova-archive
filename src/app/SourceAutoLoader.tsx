import { useEffect } from 'react'

import { BUILTIN_PREFIX, useDataSourceStore } from '@/core/store/data-source-store'

/**
 * 启动时自动恢复上次使用的数据源。
 *
 * 优先级：内置源（按 id）> 远程源（按 url）。内置源若被改过地址，从 `builtinOverrides` 取。
 */
export function SourceAutoLoader() {
  const lastActive = useDataSourceStore((s) => s.lastActive)
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const activateRemote = useDataSourceStore((s) => s.activateRemote)
  const activateBuiltin = useDataSourceStore((s) => s.activateBuiltin)

  useEffect(() => {
    if (activeSource !== null || lastActive === null) return
    // 失败静默：错误已写入 store，各页面会渲染具体原因；这里不能留未处理的 rejection
    const go = lastActive.startsWith(BUILTIN_PREFIX)
      ? activateBuiltin(lastActive.slice(BUILTIN_PREFIX.length))
      : activateRemote(lastActive)
    void go.catch(() => {})
  }, [lastActive, activeSource, activateRemote, activateBuiltin])

  return null
}
