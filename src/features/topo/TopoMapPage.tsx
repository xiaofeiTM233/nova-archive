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

/** 并行话（stm01_08_a/b/c）→ 同槽竖排小扇形。 */
interface FanUnit {
  base: string
  stories: StoryRef[]
}

function toFanUnits(stories: StoryRef[]): FanUnit[] {
  const units: FanUnit[] = []
  for (const s of stories) {
    const m = s.id.match(/^(.*?)[-_](?:[a-e])$/)
    const base = m !== null ? m[1] : s.id
    const last = units[units.length - 1]
    if (last !== undefined && last.base === base) last.stories.push(s)
    else units.push({ base, stories: [s] })
  }
  return units
}

function codeOf(s: StoryRef): string {
  if (s.orderLabel !== undefined && s.orderLabel !== '') return s.orderLabel
  const m = s.id.match(/stm\d+_(\d+)(?:[_-]([a-e]))?/)
  if (m === null) return s.id
  return m[1] + (m[2] !== undefined ? m[2] : '')
}

const PER_ROW = 5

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

  return (
    <div className="space-y-5">
      <PageBanner title="线路图" />
      <p className="text-xs text-white/70">
        主线选章 · 节点点击进入阅读 · 并行话竖排展示
      </p>
      {mainline.groups.map((g) => {
        const n = Number.parseInt(g.id, 10)
        const label = chap !== undefined ? (chap['StoryChapter.' + n + '.1'] ?? '') : ''
        const name = chap !== undefined ? (chap['StoryChapter.' + n + '.2'] ?? '') : ''
        const era = chap !== undefined ? (chap['StoryChapter.' + n + '.3'] ?? '') : ''
        const units = toFanUnits(g.stories)
        const rows: FanUnit[][] = []
        for (let i = 0; i < units.length; i += PER_ROW) rows.push(units.slice(i, i + PER_ROW))
        return (
          <GamePanel key={g.id} className="p-4">
            <div className="mb-3 flex flex-wrap items-baseline gap-2">
              <h2 className="text-base font-bold text-ss-primary-ink">
                {label !== '' ? label : '第 ' + g.id + ' 章'}
              </h2>
              {name !== '' && <span className="text-sm font-semibold text-ss-ink-strong">{name}</span>}
              {era !== '' && <span className="text-xs text-ss-ink-faint">{era}</span>}
              <span className="ml-auto text-xs text-ss-ink-faint">{g.stories.length} 篇</span>
            </div>
            <div className="space-y-1 overflow-x-auto pb-1">
              {rows.map((row, ri) => (
                <div
                  key={ri}
                  className={
                    'flex min-w-max items-center ' + (ri % 2 === 1 ? 'flex-row-reverse' : '')
                  }
                >
                  {row.map((u, ui) => (
                    <div key={u.base} className="flex items-center">
                      {ui > 0 && <TopoLink className="w-10" />}
                      {u.stories.length === 1 ? (
                        <NodeButton
                          s={u.stories[0]}
                          onClick={() => navigate('/reader?story=' + encodeURIComponent(u.stories[0].id))}
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1">
                          {u.stories.map((s, si) => (
                            <div key={s.id} className="flex items-center gap-1">
                              {si > 0 && <span className="h-2 w-px bg-white/60" aria-hidden />}
                              <NodeButton
                                s={s}
                                onClick={() => navigate('/reader?story=' + encodeURIComponent(s.id))}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {ri < rows.length - 1 && <TopoLink className="w-10 rotate-90" />}
                </div>
              ))}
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
