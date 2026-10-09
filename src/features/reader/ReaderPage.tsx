import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { NeedSource } from '@/features/library/LibraryPage'
import { useStoryIndex, useStory } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { decodeBytes, plainText } from '@/core/parse/text-rules'

/**
 * Phase 0 冒烟预览：取剧本命令流，展示前若干条对话文本。
 * 完整播放引擎（打字机 / 选项 / 回放）在 Phase 1 实现。
 */
export function ReaderPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('story')
  const { storyIndex } = useStoryIndexForReader()
  const ref = useMemo(
    () => storyIndex.find((r) => r.id === selectedId) ?? null,
    [storyIndex, selectedId],
  )
  const storyQuery = useStory(ref)
  const story = storyQuery.data
  const isLoading = storyQuery.isLoading

  if (status !== 'ready') return <NeedSource error={error} status={status} />

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-white drop-shadow">阅读器</h1>
      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>选择篇目（{storyIndex.length} 篇）</GamePanelTitle>
        </GamePanelHeader>
        <select
          className="m-4 w-full max-w-md rounded-game border border-ss-card-border bg-ss-deep px-3 py-2 text-sm text-ss-ink"
          value={selectedId ?? ''}
          onChange={(e) => {
            const v = e.target.value
            if (v) setParams({ story: v })
          }}
        >
          <option value="">— 选择篇目 —</option>
          {storyIndex.slice(0, 800).map((r) => (
            <option key={r.id} value={r.id}>
              {r.title || r.id}
            </option>
          ))}
        </select>
      </GamePanel>

      {ref !== null && (
        <GamePanel>
          <GamePanelHeader>
            <GamePanelTitle>{story?.title || ref.title}</GamePanelTitle>
            <span className="text-xs text-ss-ink-faint">
              {isLoading ? '加载中…' : `${story?.commands.length ?? ref.commandCount ?? 0} 条命令`}
            </span>
          </GamePanelHeader>
          {story !== undefined && (
            <div className="space-y-2 p-4">
              {story.summary !== '' && (
                <p className="text-xs leading-relaxed text-ss-ink-soft">{story.summary}</p>
              )}
              <PreviewLines story={story} />
              <p className="pt-2 text-xs text-ss-ink-faint">
                Phase 0 仅做数据管线冒烟预览；打字机播放、选项分支、回放将在 Phase 1 实现。
              </p>
            </div>
          )}
        </GamePanel>
      )}
    </div>
  )
}

function useStoryIndexForReader() {
  const q = useStoryIndex()
  return { storyIndex: q.data ?? [] }
}

function PreviewLines({ story }: { story: NonNullable<ReturnType<typeof useStory>['data']> }) {
  const lines: string[] = []
  for (const c of story.commands) {
    if (lines.length >= 8) break
    if (c.cmd === 'SetTalk' || c.cmd === 'SetPhoneMsg' || c.cmd === 'SetBubble') {
      const raw = c.param[2]
      if (typeof raw !== 'string') continue
      const text = plainText(decodeBytes(raw))
      if (text === '') continue
      const speaker = typeof c.param[1] === 'string' ? c.param[1] : ''
      lines.push(`${speaker}：${text.replace(/\n/g, ' / ')}`)
    }
  }
  if (lines.length === 0) {
    return <p className="text-sm text-ss-ink-soft">本篇前部没有可预览的对话。</p>
  }
  return (
    <ul className="space-y-1.5 font-story text-sm leading-relaxed">
      {lines.map((l, i) => (
        <li key={i} className="animate-fade-in text-ss-ink/90">
          {l}
        </li>
      ))}
    </ul>
  )
}
