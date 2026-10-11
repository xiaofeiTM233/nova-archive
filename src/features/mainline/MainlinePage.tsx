import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { StoryCard } from '@/core/ui/primitives/story-card'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { LineCanvas } from '@/features/topo/LineCanvas'
import { useDragScroll } from '@/features/topo/useDragScroll'
import type { MainlineChapter } from '@/core/data/types'

/**
 * 主线选章页：各章页面分离（?chapter=N 可寻址）。页内自带选章工具（海报卡/胶囊），
 * 选中章嵌入其线路图（有则嵌，如特别篇可能没有——只显示话数导航）。
 */
export function MainlinePage() {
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
  const [params, setParams] = useSearchParams()
  const chapParam = params.get('chapter')
  const activeIdx =
    chapParam !== null && /^\d+$/.test(chapParam) && Number(chapParam) < chapters.length
      ? Number(chapParam)
      : 0
  const activeCh: MainlineChapter | null = chapters[activeIdx] ?? null
  const setChapter = (i: number): void => {
    void setParams({ chapter: String(i) }, { replace: false })
  }
  // 章节选择模式：海报卡（游戏选章）⇄ 胶囊 Tab（紧凑）
  const [pickMode, setPickMode] = useState<'poster' | 'tabs'>('poster')
  const posterRef = useRef<HTMLDivElement | null>(null)
  const posterDs = useDragScroll(posterRef)
  const open = (id: string): void => {
    void navigate('/reader?story=' + encodeURIComponent(id))
  }

  return (
    <div className="space-y-4">
      <PageBanner title="主线剧情" />
      {chapters.length === 0 ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          {status !== 'ready' ? (
            <NeedSource error={error} status={status} />
          ) : (
            '数据包不含线路图数据（catalog/mainline-topo.json，需以 --data/--lang 重新构建）。'
          )}
        </GamePanel>
      ) : (
        activeCh !== null && (
          <>
            {/* 选章工具：卡片背景容器，海报卡（可拖动）⇄ 胶囊双模式 */}
            <GamePanel className="p-4">
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-sm font-bold text-ss-ink-strong">选择章节</h3>
                <button
                  type="button"
                  onClick={() => setPickMode((m) => (m === 'poster' ? 'tabs' : 'poster'))}
                  className="ml-auto rounded-pill bg-ss-tint px-2.5 py-1 text-10px font-normal text-ss-primary transition-colors hover:bg-ss-primary hover:text-white"
                >
                  切换
                </button>
              </div>
              <div
                className={
                  'flex gap-3 overflow-x-auto px-2 py-2 -m-1 select-none ' +
                  (posterDs.dragging ? 'cursor-grabbing ' : 'cursor-grab ') +
                  (pickMode === 'poster' ? '' : ' hidden')
                }
                ref={posterRef}
                onPointerDown={posterDs.onPointerDown}
                onClickCapture={posterDs.onClickCapture}
              >
                {chapters.map((c, i) => (
                  <StoryCard
                    key={c.chapter}
                    no={posterNo(c)}
                    chapter={c.label}
                    title={c.name !== '' ? c.name : '—'}
                    subtitle={
                      c.nodes.length + ' 节点 · ' + c.nodes.filter((n) => n.storyId !== undefined).length + ' 已收录'
                    }
                    onClick={() => setChapter(i)}
                    className={
                      'shrink-0 ' +
                      (i === activeIdx ? 'ring-2 ring-ss-cyan ring-offset-2 ring-offset-ss-deep' : 'opacity-90')
                    }
                  />
                ))}
              </div>
              {/* 胶囊模式：风格页同款 PillTabs */}
              <PillTabs
                className={pickMode === 'tabs' ? 'flex-wrap' : 'hidden'}
                items={chapters.map((c, i) => ({ value: String(i), label: c.label }))}
                value={String(activeIdx)}
                onChange={(v) => setChapter(Number(v))}
              />
            </GamePanel>

            {/* 章内统计与编号快捷（白卡面板） */}
            <GamePanel className="p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-lg font-black text-ss-ink-strong">
                  {activeCh.label}
                  {activeCh.name !== '' && <span>《{activeCh.name}》</span>}
                </h2>
                {activeCh.era !== '' && <span className="text-xs text-ss-ink-faint">{activeCh.era}</span>}
                <span className="ml-auto text-xs text-ss-ink-faint">
                  {activeCh.nodes.length} 节点 · {activeCh.nodes.filter((n) => n.storyId !== undefined).length} 已收录 ·{' '}
                  {activeCh.nodes.filter((n) => n.kind === 'battle').length} 战斗
                </span>
              </div>
              <CodeJumpRow ch={activeCh} onOpen={open} />
              <div className="mt-2 text-right">
                <Link
                  to="/graph?map=mainline"
                  className="text-10px text-ss-ink-faint transition-colors hover:text-ss-primary"
                >
                  完整线路图 ↗
                </Link>
              </div>
            </GamePanel>

            {/* 嵌入该章线路图 */}
            <LineCanvas ch={activeCh} onOpen={open} />
          </>
        )
      )}
    </div>
  )
}

/** 海报大编号：第 1-6 章直映，特别篇=6.5，之后 07/08/09 */
function posterNo(c: MainlineChapter): string {
  if (c.chapter <= 6) return String(c.chapter).padStart(2, '0')
  if (c.chapter === 7) return '6.5'
  return String(c.chapter - 1).padStart(2, '0')
}

/** 编号快捷行：01 02 … BT01 … 点击直达该话 */
function CodeJumpRow(props: { ch: MainlineChapter; onOpen: (id: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1">
      {props.ch.nodes
        .slice()
        .sort((a, b) => a.depth - b.depth || Math.abs(a.lane) - Math.abs(b.lane))
        .map((n) => (
          <button
            key={n.script}
            type="button"
            title={n.title}
            onClick={() => {
              if (n.storyId !== undefined) props.onOpen(n.storyId)
            }}
            className="min-w-8 rounded-pill bg-ss-primary-deep px-2.5 py-0.5 text-center text-xs font-medium text-white transition-colors hover:bg-ss-primary"
          >
            {n.code}
          </button>
        ))}
    </div>
  )
}
