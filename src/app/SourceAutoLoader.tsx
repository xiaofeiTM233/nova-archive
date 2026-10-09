import { useEffect } from 'react'

import { useDataSourceStore } from '@/core/store/dataSourceStore'

/** 启动时自动恢复上次使用的远程数据源。 */
export function SourceAutoLoader() {
  const remoteSources = useDataSourceStore((s) => s.remoteSources)
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const activateRemote = useDataSourceStore((s) => s.activateRemote)

  useEffect(() => {
    if (activeSource !== null) return
    const last = remoteSources[remoteSources.length - 1]
    if (last !== undefined) void activateRemote(last.url, last.name)
  }, [remoteSources, activeSource, activateRemote])

  return null
}
