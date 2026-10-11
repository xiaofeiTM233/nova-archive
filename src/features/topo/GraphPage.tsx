import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { SectionBar } from '@/core/ui/primitives/story-card'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { LineCanvas } from './LineCanvas'
import type { MainlineTopo } from '@/core/data/types'

/** 线路图注册表：每个图一个独立页面（?map=key）。主线是其中一图，将来活动图在此登记。 */
interface GraphMapEntry {
  key: string
  title: string
  description: string
  load: (source: NonNullable<ReturnType<typeof useDataSourceStore.getState>['activeSource']>) => Promise<MainlineTopo | null>
}

const GRAPH_MAPS: GraphMapEntry[] = [
  {
    key: 'mainline',
    title: '主线线路图',
    description: '主线全章的关卡线路，按剧情内时间排布。',
    load: async (source) => (source.getMainlineTopo !== undefined ? ((await source.getMainlineTopo()) ?? null) : null),
  },
]

/**
 * 线路图页面（?map=key）：一图一页，类似「每个剧情一个页面」。
 * 主线选章页内嵌的是同一数据的单章段落；此页展示整张图。
 */
export function GraphPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const navigate = useNavigate()
  const source = useDataSourceStore((s) => s.activeSource)
  const ready = status === 'ready' && source !== null
  const [params] = useSearchParams()
  const mapKey = params.get('map') ?? 'mainline'
  const entry = GRAPH_MAPS.find((m) => m.key === mapKey)

  const topoQ = useQuery({
    queryKey: ['graph-map', source?.id ?? 'none', mapKey],
    queryFn: () => entry!.load(source!),
    enabled: ready && entry !== undefined,
  })
  const chapters = topoQ.data?.chapters ?? []
  const open = (id: string): void => {
    void navigate('/reader?story=' + encodeURIComponent(id))
  }

  return (
    <div className="space-y-5">
      <PageBanner title={entry?.title ?? '线路图'} />
      {entry === undefined ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">没有这个线路图（?map={mapKey}）。</GamePanel>
      ) : (
        <>
          <p className="text-xs text-white/70">
            {entry.description} 白卡 = 剧情，青卡 + 双剑 = 战斗，灰卡 = 无剧本存档；节点悬停看关卡详情。
          </p>
          {chapters.length === 0 ? (
            <GamePanel className="p-6 text-sm text-ss-ink-soft">
              {status !== 'ready' ? (
                <NeedSource error={error} status={status} />
              ) : (
                '该线路图暂无数据（catalog/mainline-topo.json，需以 --data/--lang 重新构建）。'
              )}
            </GamePanel>
          ) : (
            chapters.map((c) => (
              <section key={c.chapter} className="space-y-2">
                <SectionBar text={c.label + (c.name !== '' ? '《' + c.name + '》' : '')} className="self-start" />
                <LineCanvas ch={c} onOpen={open} />
              </section>
            ))
          )}
        </>
      )}
    </div>
  )
}
