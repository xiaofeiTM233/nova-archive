import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { pageTitle } from '@/app/nav-items'
import { SectionBar } from '@/core/ui/primitives/section-bar'
import { NeedSource } from '@/core/ui/primitives/need-source'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { LineCanvas } from './LineCanvas'
import { mainlineReaderUrl } from './next-story'
import type { MainlineTopo } from '@/core/data/types'

/** 线路图注册表：每个图一个独立页面（?map=key）。主线是其中一图，将来活动图在此登记。 */
interface GraphMapEntry {
  key: string
  load: (source: NonNullable<ReturnType<typeof useDataSourceStore.getState>['activeSource']>) => Promise<MainlineTopo | null>
}

const GRAPH_MAPS: GraphMapEntry[] = [
  {
    key: 'mainline',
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
  // 进阅读器带来源（graph）+ 章下标：播完后给「返回线路图（整图）」与「下一话」
  const open = (id: string, chapterIndex: number): void => {
    void navigate(mainlineReaderUrl(id, chapterIndex, 'graph'))
  }

  return (
    <div className="space-y-5">
      <PageBanner title={pageTitle('/graph')} />
      {entry === undefined ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">没有这个线路图（?map={mapKey}）。</GamePanel>
      ) : chapters.length === 0 ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          {status !== 'ready' ? (
            <NeedSource error={error} status={status} />
          ) : (
            '该线路图暂无数据。'
          )}
        </GamePanel>
      ) : (
        chapters.map((c, ci) => (
          <section key={c.chapter} className="space-y-2">
            <SectionBar text={c.label + (c.name !== '' ? '《' + c.name + '》' : '')} className="self-start" />
            <LineCanvas ch={c} onOpen={(id) => open(id, ci)} />
          </section>
        ))
      )}
    </div>
  )
}
