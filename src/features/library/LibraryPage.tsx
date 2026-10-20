import { Link } from 'react-router-dom'

import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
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
    return <NeedSource error={error} status={status} title="档案库" />
  }

  return (
    <div className="space-y-4">
      <PageBanner title="档案库" description="主线 / 角色个人剧情 / 活动 / 秘闻 / 委托对话等 9 大类目录。" />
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
                    <li key={s.id}>
                      <Link
                        to={`/reader?story=${encodeURIComponent(s.id)}`}
                        className="block truncate rounded-game px-2 py-1 text-sm text-ss-ink transition-colors hover:bg-ss-tint hover:text-ss-primary"
                        title={s.title}
                      >
                        {s.orderLabel !== undefined && s.orderLabel !== '' && (
                          <span className="mr-1.5 text-xs text-ss-ink-faint">{s.orderLabel}</span>
                        )}
                        {s.title}
                      </Link>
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

/**
 * 数据源未就绪时的占位面板。
 *
 * `title` 用于让「整页早返回」的调用方仍然显示页首标题条——否则这些页面在无数据源时
 * 页头会整条消失，与本页有数据时的布局不一致。在页面内部（已有 PageBanner 的
 * MainlinePage / GraphPage）条件渲染本组件时不要传 title，否则会出现两条标题。
 */
export function NeedSource({ error, status, title }: { error: string | null; status: string; title?: string }) {
  return (
    <div className={title !== undefined ? 'space-y-4' : undefined}>
      {title !== undefined && <PageBanner title={title} />}
      <GamePanel className="p-6 text-center">
        {status === 'error' ? (
          <>
            <p className="text-sm font-bold text-red-400">数据源加载失败</p>
            <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded-card bg-ss-deep/60 p-2.5 text-left text-xs leading-relaxed text-red-300">
              {error ?? '未知错误'}
            </pre>
            <p className="mt-2 text-xs text-ss-ink-faint">
              连接成功前此提示会一直保留。若是本地演示源，请先运行 <span className="font-mono">npm run serve:data</span>。
            </p>
          </>
        ) : status === 'loading' ? (
          <p className="text-sm text-ss-ink-soft">正在连接数据源…</p>
        ) : (
          <p className="text-sm text-ss-ink-soft">
            尚未配置数据源。请先在「设置」中导入本地数据包或配置远程数据源。
          </p>
        )}
        <Link
          to="/settings"
          className="mt-3 inline-block rounded-game border border-ss-primary/70 px-4 py-2 text-sm text-ss-primary hover:border-ss-primary"
        >
          去配置 →
        </Link>
      </GamePanel>
    </div>
  )
}
