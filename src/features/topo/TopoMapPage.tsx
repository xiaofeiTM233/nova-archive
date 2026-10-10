import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { TopoNode, TopoLink } from '@/core/ui/primitives/topo-node'
import { NeedSource } from '@/features/library/LibraryPage'
import { useCollectionTree } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import type { StoryRef } from '@/core/data/types'

function codeOf(s: StoryRef): string {
  if (s.orderLabel !== undefined && s.orderLabel !== '') return s.orderLabel
  const m = s.id.match(/stm\d+_(\d+)(?:[_-]([a-e]))?/)
  if (m === null) return s.id
  return m[1] + (m[2] !== undefined ? m[2] : '')
}

/** 并行话（stm01_08_a/b/c）归并为同槽竖排。 */
function slotsOf(stories: StoryRef[]): StoryRef[][] {
  const slots: StoryRef[][] = []
  for (const s of stories) {
    const base = s.id.replace(/[-_][a-e]$/, '')
    const last = slots[slots.length - 1]
    if (last !== undefined && last[0].id.replace(/[-_][a-e]$/, '') === base) last.push(s)
    else slots.push([s])
  }
  return slots
}

// __TP2__
export function TopoMapPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const navigate = useNavigate()
  const { collections } = useCollectionTree()
  const mainline = useMemo(
    () => collections.find((c) => c.kind === 'mainline') ?? null,
    [collections],
  )

  // 章节名（storychapter 文本表，可选能力）
  const source = useDataSourceStore((s) => s.activeSource)
  const chapQ = useQuery({
    queryKey: ['text-storychapter', source?.id ?? 'none'],
    queryFn: () => source!.getTextTable!('zh-CN', 'storychapter'),
    enabled: source?.getTextTable !== undefined,
  })
  const chap = chapQ.data

  if (status !== 'ready') return <NeedSource error={error} status={status} />
  if (mainline === null) {
    return (
      <div className="space-y-4">
        <PageBanner title="线路图" />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          数据包中没有主线目录（catalog/collections.json 的 mainline 分类）。
        </GamePanel>
      </div>
    )
  }

  const open = (s: StoryRef): void => {
    void navigate('/reader?story=' + encodeURIComponent(s.id))
  }

  return (
    <div className="space-y-4">
      <PageBanner title="线路图" />
      <p className="text-xs text-white/70">主线选章 · 一章一条线 · 点击节点进入阅读</p>
      {mainline.groups.map((g) => {
        const n = Number.parseInt(g.id, 10)
        const label = chap !== undefined ? (chap['StoryChapter.' + n + '.1'] ?? '第 ' + g.id + ' 章') : '第 ' + g.id + ' 章'
        const name = chap !== undefined ? (chap['StoryChapter.' + n + '.2'] ?? '') : ''
        const era = chap !== undefined ? (chap['StoryChapter.' + n + '.3'] ?? '') : ''
        const slots = slotsOf(g.stories)
        return (
          <GamePanel key={g.id} className="p-4">
            <div className="mb-3 flex flex-wrap items-baseline gap-2">
              <h2 className="text-base font-bold text-ss-primary-ink">{label}</h2>
              {name !== '' && <span className="text-sm font-semibold text-ss-ink-strong">{name}</span>}
              {era !== '' && <span className="text-xs text-ss-ink-faint">{era}</span>}
              <span className="ml-auto text-xs text-ss-ink-faint">{g.stories.length} 篇</span>
            </div>
            {/* 一章一条：单行连续节点链，长章横向滚动 */}
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-max items-center">
                {slots.map((slot, si) => (
                  <div key={si} className="flex items-center">
                    {si > 0 && <TopoLink className="w-9" />}
                    {slot.length === 1 ? (
                      <NodeButton s={slot[0]} onClick={() => open(slot[0])} />
                    ) : (
                      <div className="flex flex-col items-center">
                        {slot.map((s, k) => (
                          <div key={s.id} className="flex flex-col items-center">
                            {k > 0 && <span className="h-1.5 w-0.5 bg-white/60" aria-hidden />}
                            <NodeButton s={s} onClick={() => open(s)} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </GamePanel>
        )
      })}
      {mainline.groups.length === 0 && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">主线目录为空。</GamePanel>
      )}
    </div>
  )
}

function NodeButton(props: { s: StoryRef; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="shrink-0 cursor-pointer text-left transition-transform hover:scale-[1.05] focus-visible:outline-2 focus-visible:outline-ss-cyan"
      title={props.s.title}
    >
      <TopoNode code={codeOf(props.s)} title={props.s.title} />
    </button>
  )
}
