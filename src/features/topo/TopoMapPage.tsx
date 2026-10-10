import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { TimePill, TopoNode, TopoLink } from '@/core/ui/primitives/topo-node'
import { NeedSource } from '@/features/library/LibraryPage'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import type { MainlineNode } from '@/core/data/types'

// __TP2__
export function TopoMapPage() {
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

  if (status !== 'ready') return <NeedSource error={error} status={status} />
  if (topoQ.isLoading) {
    return (
      <div className="space-y-4">
        <PageBanner title="线路图" />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">加载中…</GamePanel>
      </div>
    )
  }
  const chapters = topoQ.data?.chapters ?? []
  if (chapters.length === 0) {
    return (
      <div className="space-y-4">
        <PageBanner title="线路图" />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          数据包不含线路图数据（catalog/mainline-topo.json，需以 --lang 提供文本表重新构建）。
        </GamePanel>
      </div>
    )
  }

  const open = (id: string): void => {
    void navigate('/reader?story=' + encodeURIComponent(id))
  }

  return (
    <div className="space-y-4">
      <PageBanner title="线路图" />
      <p className="text-xs text-white/70">主线选章 · 一章一条线 · 点击剧情节点进入阅读</p>
      {chapters.map((ch) => (
        <GamePanel key={ch.chapter} className="p-4">
          <div className="mb-3 flex flex-wrap items-baseline gap-2">
            <h2 className="text-base font-bold text-ss-primary-ink">{ch.label}</h2>
            {ch.name !== '' && <span className="text-sm font-semibold text-ss-ink-strong">{ch.name}</span>}
            {ch.era !== '' && <span className="text-xs text-ss-ink-faint">{ch.era}</span>}
            <span className="ml-auto text-xs text-ss-ink-faint">{ch.nodes.length} 节点</span>
          </div>
          <div className="overflow-x-auto pb-1">
            <div className="flex min-w-max items-start">
              {ch.nodes.map((node, i) => (
                <div key={node.code + String(i)} className="flex items-start">
                  {i > 0 && <TopoLink className="mt-7 w-8 shrink-0" />}
                  <NodeUnit node={node} onOpen={open} />
                </div>
              ))}
            </div>
          </div>
        </GamePanel>
      ))}
    </div>
  )
}

function NodeUnit(props: { node: MainlineNode; onOpen: (id: string) => void }) {
  const node = props.node
  return (
    <div className="flex flex-col items-center">
      {node.time !== undefined && <TimePill text={node.time} />}
      <NodeCard node={node} onOpen={props.onOpen} />
      {/* 分支扇形：树状展开——主干从父节点底部中点引出，每条分支独立横向接管，互不相连 */}
      {node.fan !== undefined && node.fan.length > 0 && (
        <div className="relative ml-20 mt-0.5 flex flex-col items-start border-l-2 border-white/60 pl-4">
          {node.fan.map((f, k) => (
            <div key={f.code + String(k)} className="relative flex items-center gap-1.5 py-0.5">
              <span className="absolute -left-4 top-1/2 h-0.5 w-4 bg-white/60" aria-hidden />
              {f.time !== undefined && <TimePill text={f.time} />}
              <NodeCard node={f} onOpen={props.onOpen} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function NodeCard(props: { node: MainlineNode; onOpen: (id: string) => void }) {
  const node = props.node
  if (node.storyId !== undefined) {
    return (
      <button
        type="button"
        onClick={() => props.onOpen(node.storyId!)}
        className="shrink-0 cursor-pointer text-left transition-transform hover:scale-[1.05] focus-visible:outline-2 focus-visible:outline-ss-cyan"
        title={node.title}
      >
        <TopoNode code={node.code} title={node.title} variant={node.kind === 'battle' ? 'battle' : 'story'} />
      </button>
    )
  }
  return (
    <div className="shrink-0" title={node.title + '（无剧本存档）'}>
      <TopoNode code={node.code} title={node.title} variant={node.kind === 'battle' ? 'battle' : 'story'} />
    </div>
  )
}
