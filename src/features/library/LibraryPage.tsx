import { Link } from 'react-router-dom'

import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { useCollectionTree } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'

const KIND_LABEL: Record<string, string> = {
  mainline: '主线剧情',
  character: '角色个人剧情',
  activity: '活动剧情',
  secret: '秘闻',
  sidestory: '故事集支线',
  'npc-bond': '星塔 NPC 好感',
  prologue: '序章',
  'battle-bubble': '存目战斗气泡',
  commission: '委托对话',
}

export function LibraryPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const { collections, isLoading } = useCollectionTree()

  if (status !== 'ready') {
    return <NeedSource error={error} status={status} />
  }

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-white drop-shadow">档案库</h1>
      {isLoading && <p className="text-sm text-ss-ink-soft">加载中…</p>}
      {collections.map((c) => (
        <GamePanel key={c.id}>
          <GamePanelHeader>
            <GamePanelTitle>
              {c.title}
              <span className="ml-2 text-xs text-ss-ink-faint">
                {KIND_LABEL[c.kind] ?? c.kind} · {c.storyCount} 篇
              </span>
            </GamePanelTitle>
          </GamePanelHeader>
          <div className="divide-y divide-ss-card-border/60">
            {c.groups.map((g) => (
              <div key={g.id} className="px-4 py-3">
                <div className="mb-1.5 text-xs text-ss-ink-soft">
                  {g.title}
                  {g.era !== undefined && g.era !== '' && (
                    <span className="ml-2 text-ss-ink-faint">{g.era}</span>
                  )}
                </div>
                <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {g.stories.map((s) => (
                    <li key={s.id} className="flex items-center gap-1">
                      <Link
                        to={`/reader?story=${encodeURIComponent(s.id)}`}
                        className="block min-w-0 flex-1 truncate rounded-game px-2 py-1 text-sm text-ss-ink transition-colors hover:bg-ss-tint hover:text-ss-primary"
                        title={s.title}
                      >
                        {s.orderLabel !== undefined && s.orderLabel !== '' && (
                          <span className="mr-1.5 text-xs text-ss-ink-faint">{s.orderLabel}</span>
                        )}
                        {s.title}
                      </Link>
                      {s.hasBranch === true && (
                        <Link
                          to={`/branch?story=${encodeURIComponent(s.id)}`}
                          title="分支拓扑"
                          className="shrink-0 rounded-pill px-1.5 py-1 text-xs text-ss-ink-faint transition-colors hover:bg-ss-tint hover:text-ss-primary"
                        >
                          ◆
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </GamePanel>
      ))}
      {collections.length === 0 && !isLoading && (
        <p className="text-sm text-ss-ink-soft">数据包未包含目录树（catalog/collections.json）。</p>
      )}
    </div>
  )
}

export function NeedSource({ error, status }: { error: string | null; status: string }) {
  return (
    <GamePanel className="p-6 text-center">
      <p className="text-sm text-ss-ink-soft">
        {status === 'error'
          ? `数据源加载失败：${error ?? '未知错误'}`
          : '尚未配置数据源。请先在「设置」中导入本地数据包或配置远程数据源。'}
      </p>
      <Link
        to="/settings"
        className="mt-3 inline-block rounded-game border border-ss-primary/70 px-4 py-2 text-sm text-ss-primary hover:border-ss-primary"
      >
        去配置 →
      </Link>
    </GamePanel>
  )
}
