import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { NeedSource } from '@/features/library/LibraryPage'
import { useStoryIndex } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'

/** Heartlink = pm 剧本的手机视图（docs/data-model.md §4.6）。Phase 2 实现播放。 */
export function HeartlinkPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const manifest = useDataSourceStore((s) => s.manifest)
  const { storyIndex } = useStoryIndexForHeartlink()

  if (status !== 'ready') return <NeedSource error={error} status={status} />

  const phoneStories = storyIndex.filter((r) => r.entry === 'phone')
  const contactIds = new Set(
    phoneStories.map((r) => r.contactId ?? r.ownerId ?? '').filter((v) => v !== ''),
  )

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-white drop-shadow">Heartlink 心链</h1>
      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>会话目录</GamePanelTitle>
          <span className="text-xs text-ss-ink-faint">
            {manifest?.capabilities.phone === true
              ? `${contactIds.size} 位联系人 · ${phoneStories.length} 话`
              : '当前数据包未收录短信剧情'}
          </span>
        </GamePanelHeader>
        <div className="p-4 text-sm text-ss-ink-soft">
          {phoneStories.length === 0 ? (
            <p>数据包中没有 entry=phone 的篇目。</p>
          ) : (
            <p>
              Phase 0 仅统计入口（联系人 {contactIds.size} 个、话数 {phoneStories.length}）。
              手机容器、聊天气泡、逐条播放与短信内选项将在 Phase 2 实现。
            </p>
          )}
        </div>
      </GamePanel>
    </div>
  )
}

function useStoryIndexForHeartlink() {
  const q = useStoryIndex()
  return { storyIndex: q.data ?? [] }
}
