import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { NeedSource } from '@/features/library/LibraryPage'
import { useSpeakers, useStory, useStoryIndex } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { extractBeats } from '@/core/passes/beats'
import { buildBranchGraph } from './graph'
import { GraphView } from './GraphView'

/** 线性分支列表（移动端降级视图）：缩进表达分支层级，连续句合并为首句 + 计数。 */
function ListView(props: {
  beats: ReturnType<typeof extractBeats>['beats']
  onJump: (beatIdx: number) => void
}) {
  const items: Array<{ depth: number; label: string; beatIdx: number }> = []
  let depth = 0
  let buf: { label: string; count: number; beatIdx: number } | null = null
  const flush = (): void => {
    if (buf !== null) {
      items.push({ depth, label: buf.label + (buf.count > 1 ? `（${buf.count} 句）` : ''), beatIdx: buf.beatIdx })
      buf = null
    }
  }
  props.beats.forEach((b, i) => {
    if (b.k === 'talk' || b.k === 'bubble') {
      const text = b.k === 'talk' && b.sticker ? '［表情］' : b.text
      if (buf === null) buf = { label: (b.speaker !== '' ? b.speaker + '：' : '') + text, count: 1, beatIdx: i }
      else buf.count++
      return
    }
    flush()
    if (b.k === 'branch_open') {
      depth++
      items.push({ depth, label: '▸ 分支：' + b.option, beatIdx: i })
    } else if (b.k === 'merge') {
      depth = Math.max(0, depth - 1)
      items.push({ depth, label: '— 合流（' + b.count + ' 条分支）—', beatIdx: i })
    } else if (b.k === 'choice') {
      items.push({ depth, label: '◆ ' + (b.prompt !== '' ? b.prompt : '选项') + '（' + b.options.length + ' 项）', beatIdx: i })
    } else if (b.k === 'wave') {
      items.push({ depth, label: '·· 话题 ' + b.no + ' ··', beatIdx: i })
    } else if (b.k === 'scene') {
      items.push({ depth, label: '◎ ' + [b.time, b.date, b.place].filter(Boolean).join(' · '), beatIdx: i })
    }
  })
  flush()
  return (
    <div className="space-y-0.5">
      {items.map((it, i) => (
        <button
          key={i}
          type="button"
          onClick={() => props.onJump(it.beatIdx)}
          className="block w-full truncate rounded-card px-2 py-1 text-left text-sm text-ss-ink transition-colors hover:bg-ss-tint"
          style={{ paddingLeft: 8 + it.depth * 20 }}
        >
          <span className={it.label.startsWith('▸') ? 'font-semibold text-ss-primary' : ''}>{it.label}</span>
        </button>
      ))}
    </div>
  )
}

// __BG2__
export function BranchGraphPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const storyId = params.get('story')

  const storyIndexQ = useStoryIndex()
  const refs = useMemo(() => storyIndexQ.data ?? [], [storyIndexQ.data])
  const ref = useMemo(() => refs.find((r) => r.id === storyId) ?? null, [refs, storyId])
  const storyQ = useStory(ref)
  const story = storyQ.data
  const speakersQ = useSpeakers()
  const speakers = useMemo(() => speakersQ.data?.names ?? {}, [speakersQ.data])
  const [mode, setMode] = useState<'graph' | 'list'>('graph')

  const extract = useMemo(
    () => (story !== undefined ? extractBeats(story.commands, { speakers }) : null),
    [story, speakers],
  )
  const graph = useMemo(() => (extract !== null ? buildBranchGraph(extract.beats) : null), [extract])

  const jump = (beatIdx: number): void => {
    navigate('/reader?story=' + encodeURIComponent(storyId ?? '') + '&at=' + beatIdx)
  }

  if (status !== 'ready') return <NeedSource error={error} status={status} />

  return (
    <div className="space-y-4">
      <PageBanner title="分支拓扑" />
      <GamePanel className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={storyId ?? ''}
            onChange={(e) => setParams({ story: e.target.value })}
            className="min-w-0 max-w-full flex-1 rounded-pill border border-ss-card-border bg-white px-3 py-1.5 text-sm text-ss-ink outline-none focus:border-ss-primary sm:max-w-md"
          >
            <option value="">选择篇目…</option>
            {refs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title + (r.hasBranch === true ? ' ◆' : '')}
              </option>
            ))}
          </select>
          {graph !== null && graph.nodes.some((n) => n.kind === 'choice') && (
            <div className="flex overflow-hidden rounded-pill border border-ss-card-border">
              {(['graph', 'list'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={
                    'px-3 py-1.5 text-xs font-semibold transition-colors ' +
                    (mode === m ? 'bg-ss-primary text-white' : 'bg-white text-ss-ink-soft hover:bg-ss-tint')
                  }
                >
                  {m === 'graph' ? '拓扑图' : '线性列表'}
                </button>
              ))}
            </div>
          )}
          {extract !== null && (
            <span className="text-xs text-ss-ink-faint">
              {extract.beats.length} 句 · {graph?.nodes.filter((n) => n.kind === 'choice').length ?? 0} 个分支点
            </span>
          )}
        </div>
      </GamePanel>

      {ref === null && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          选择一篇剧情查看分支拓扑；带 ◆ 标记的篇目含选项分支。节点点击可跳转阅读器定位。
        </GamePanel>
      )}
      {ref !== null && storyQ.isLoading && <GamePanel className="p-6 text-sm text-ss-ink-soft">加载中…</GamePanel>}
      {ref !== null && graph !== null && (
        <GamePanel className="p-3">
          {mode === 'graph' ? (
            <GraphView graph={graph} onNodeClick={jump} />
          ) : (
            <ListView beats={extract?.beats ?? []} onJump={jump} />
          )}
        </GamePanel>
      )}
    </div>
  )
}
