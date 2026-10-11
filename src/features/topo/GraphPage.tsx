import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { SectionBar } from '@/core/ui/primitives/story-card'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { LineCanvas } from './LineCanvas'

/**
 * 通用线路图页：与主线选章解耦——主线不一定有线路图（如 6.5），
 * 线路图也不一定是主线（将来活动也可有自己的图）。当前收录主线全章，逐章连续展示。
 */
export function GraphPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const navigate = useNavigate()
  const source = useDataSourceStore((s) => s.activeSource)
  const ready = status === 'ready' && source !== null
  const topoQ = useQuery({
    queryKey: ['mainline-topo', source?.id ?? 'none'],
    queryFn: () => source!.getMainlineTopo!(),
    enabled: ready && source?.getMainlineTopo !== undefined,
  })
  const chapters = topoQ.data?.chapters ?? []
  const open = (id: string): void => {
    void navigate('/reader?story=' + encodeURIComponent(id))
  }

  return (
    <div className="space-y-5">
      <PageBanner title="线路图" />
      <p className="text-xs text-white/70">
        关卡节点按剧情内时间排布（同一时刻的事件对齐同列）；白卡 = 剧情，青卡 + 双剑 = 战斗，灰卡 = 无剧本存档。
      </p>
      {chapters.length === 0 ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          {status !== 'ready' ? (
            <NeedSource error={error} status={status} />
          ) : (
            '数据包不含线路图数据（catalog/mainline-topo.json，需以 --data/--lang 重新构建）。'
          )}
        </GamePanel>
      ) : (
        chapters.map((c) => (
          <section key={c.chapter} className="space-y-2">
            <SectionBar
              text={c.label + (c.name !== '' ? '《' + c.name + '》' : '')}
              className="self-start"
            />
            <LineCanvas ch={c} onOpen={open} />
          </section>
        ))
      )}
    </div>
  )
}
