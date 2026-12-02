// src/features/search/SearchPage.tsx
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { pageTitle } from '@/app/nav-items'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Combobox } from '@/components/ui/combobox'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MarkupText } from '@/core/ui/primitives/markup-text'
import { NeedSource } from '@/core/ui/primitives/need-source'
import { indexSpeakerNames, relabelPlayerSpeaker } from '@/core/data/speakers'
import { useSpeakers, useStoryIndex } from '@/core/queries/useLibrary'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { usePlayerName } from '@/core/store/reader-store'
import type { MainlineTopo, StoryRef } from '@/core/data/types'
import { cacheGetSearch, cachePutSearch } from '@/core/data/cache'
import {
  INDEX_REVISION,
  finalizeIndex,
  presetIsCurrent,
  runSearch,
  type SearchDoc,
  type SearchIndex,
} from './search-index'
import {
  EMPTY_FILTERS,
  categoryLabel,
  computeFacets,
  docLabel,
  filterHits,
  groupHits,
  hasFilters,
  matchedText,
  snippetFor,
  type ResultFilters,
  type StoryGroup,
} from './results'

/** IndexedDB 中持久化的索引（含数据包指纹，重建后自动失效）。 */
interface CachedSearch {
  fingerprint: string
  index: SearchIndex
}

const BATCH_SIZE = 20
/** 每篇默认露几条命中，其余折叠 */
const PREVIEW_ROWS = 3

/**
 * 索引获取管线（三级）：
 * 1. IndexedDB 缓存命中（指纹 = 索引格式版本 + 数据包版本 + 构建时间 + 篇数）→ 秒开；
 * 2. 数据包预置索引（capabilities.search）→ 免解析直读（格式过旧的包内索引会被跳过）；
 * 3. Web Worker 运行时建索引（提取在 Worker 内，主线程只做取篇 IO 与分批投递）。
 *
 * 指纹带 INDEX_REVISION：提取口径一变（如新增场景标题），旧缓存就自动重做，
 * 否则用户会一直持着「搜不到场景」的老索引。
 */
async function ensureSearchIndex(
  source: NonNullable<ReturnType<typeof useDataSourceStore.getState>['activeSource']>,
  refs: StoryRef[],
  speakerNames: Record<string, string>,
  onProgress: (done: number, total: number) => void,
): Promise<SearchIndex | null> {
  if (refs.length === 0) return null
  const manifest = await source.getManifest()
  const fingerprint = `${INDEX_REVISION}:${manifest.version}:${manifest.generatedAt ?? ''}:${refs.length}`
  const cached = await cacheGetSearch<CachedSearch>(source.id).catch(() => undefined)
  if (cached !== undefined && cached.fingerprint === fingerprint) return cached.index

  // 随包预置索引
  if (source.getSearchIndex !== undefined && manifest.capabilities.search) {
    try {
      const preset = await source.getSearchIndex()
      // 包里的预置索引可能是旧版格式（无 kind、不含场景）→ 丢弃，下面的 Worker 路径重建
      if (preset !== null && presetIsCurrent(preset.docs)) {
        const index = finalizeIndex(preset.docs as SearchDoc[])
        await cachePutSearch(source.id, { fingerprint, index } satisfies CachedSearch).catch(() => {})
        onProgress(refs.length, refs.length)
        return index
      }
    } catch {
      // 预置缺失 → 运行时建
    }
  }

  // Worker 运行时建索引（分批请求-响应）
  const worker = new Worker(new URL('./search-worker.ts', import.meta.url), { type: 'module' })
  try {
    const docs: SearchDoc[] = []
    let done = 0
    for (let i = 0; i < refs.length; i += BATCH_SIZE) {
      const batch = refs.slice(i, i + BATCH_SIZE)
      const items: Array<{ ref: (typeof batch)[number]; commands: import('@/core/data/types').StoryCommand[]; speakerNames: Record<string, string> }> = []
      for (const ref of batch) {
        try {
          const story = await source.getStory(ref)
          items.push({ ref, commands: story.commands, speakerNames })
        } catch {
          // 单篇失败不影响整体索引
        }
      }
      const batchDocs = await new Promise<SearchDoc[]>((resolve, reject) => {
        const onMessage = (e: MessageEvent): void => {
          if (e.data?.type === 'batchDone') {
            worker.removeEventListener('message', onMessage)
            resolve(e.data.docs as SearchDoc[])
          }
        }
        worker.addEventListener('message', onMessage)
        worker.onerror = () => {
          worker.removeEventListener('message', onMessage)
          reject(new Error('检索索引 Worker 异常'))
        }
        worker.postMessage({ type: 'batch', items })
      })
      docs.push(...batchDocs)
      done += batch.length
      onProgress(done, refs.length)
    }
    const index = finalizeIndex(docs)
    await cachePutSearch(source.id, { fingerprint, index } satisfies CachedSearch).catch(() => {})
    return index
  } finally {
    worker.terminate()
  }
}

/**
 * 线路图节点信息：篇目可读标题（篇目表里标题就是 id 时补上）、关卡时间与章节时代（结果行时间兜底）。
 */
interface TopoStoryMeta {
  titles: ReadonlyMap<string, string>
  times: ReadonlyMap<string, string>
  eras: ReadonlyMap<string, string>
}

function useTopoStoryMeta(): TopoStoryMeta {
  const status = useDataSourceStore((s) => s.status)
  const source = useDataSourceStore((s) => s.activeSource)
  const q = useQuery({
    queryKey: ['mainline-topo', source?.id ?? 'none'],
    queryFn: () => source!.getMainlineTopo!(),
    enabled: status === 'ready' && source?.getMainlineTopo !== undefined,
  })
  return useMemo(() => {
    const titles = new Map<string, string>()
    const times = new Map<string, string>()
    const eras = new Map<string, string>()
    const walk = (n: MainlineTopo['chapters'][number]['nodes'][number], era: string): void => {
      if (n.storyId !== undefined) {
        if (n.title !== '' && !titles.has(n.storyId)) titles.set(n.storyId, n.title)
        if (n.time !== undefined && n.time.trim() !== '' && !times.has(n.storyId)) {
          times.set(n.storyId, n.time.replace(/\s+/g, ' ').trim())
        }
        if (era !== '' && !eras.has(n.storyId)) eras.set(n.storyId, era)
      }
      for (const b of n.be ?? []) walk(b, era)
    }
    for (const ch of q.data?.chapters ?? []) {
      const era = (ch.era ?? '').replace(/\s+/g, '')
      for (const n of ch.nodes) walk(n, era)
    }
    return { titles, times, eras }
  }, [q.data])
}

type ViewMode = 'rendered' | 'raw'

export function SearchPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const source = useDataSourceStore((s) => s.activeSource)
  const navigate = useNavigate()

  const storyIndexQ = useStoryIndex()
  const refs = useMemo(() => storyIndexQ.data ?? [], [storyIndexQ.data])
  const speakersQ = useSpeakers()
  // 索引里主角行落的是哨兵（见 indexSpeakerNames），改名不会让缓存失效
  const indexNames = useMemo(() => indexSpeakerNames(speakersQ.data), [speakersQ.data])
  const playerName = usePlayerName()
  const topoMeta = useTopoStoryMeta()
  const topoTitles = topoMeta.titles

  // 索引与其归属数据源绑在一起：换源后旧索引自动失效，不需要在 effect 里同步清状态
  const [indexState, setIndexState] = useState<{ sourceId: string; index: SearchIndex } | null>(null)
  const [progressState, setProgressState] = useState<
    { sourceId: string; done: number; total: number } | null
  >(null)
  const [errorState, setErrorState] = useState<{ sourceId: string; message: string } | null>(null)
  const [retryToken, setRetryToken] = useState(0)
  const sourceId = source?.id ?? ''
  const index = indexState !== null && indexState.sourceId === sourceId ? indexState.index : null
  const progress =
    progressState !== null && progressState.sourceId === sourceId
      ? { done: progressState.done, total: progressState.total }
      : null
  const indexError =
    errorState !== null && errorState.sourceId === sourceId ? errorState.message : null
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<ResultFilters>(EMPTY_FILTERS)
  const [mode, setMode] = useState<ViewMode>('rendered')
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const inputRef = useRef<HTMLInputElement | null>(null)

  // 索引获取（缓存/预置/Worker 三级管线）；数据源或说话人表变化时重建
  useEffect(() => {
    if (status !== 'ready' || source === null || refs.length === 0) return
    const id = source.id
    let alive = true
    const t = window.setTimeout(() => {
      if (!alive) return
      setErrorState(null)
      setProgressState({ sourceId: id, done: 0, total: refs.length })
      void ensureSearchIndex(source, refs, indexNames, (done, total) => {
        if (alive) setProgressState({ sourceId: id, done, total })
      })
        .then((idx) => {
          if (!alive || idx === null) return
          setIndexState({ sourceId: id, index: idx })
          setProgressState(null)
        })
        .catch((err) => {
          if (!alive) return
          setProgressState(null)
          setErrorState({
            sourceId: id,
            message: err instanceof Error ? err.message : String(err),
          })
        })
    }, 0)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [source, refs, indexNames, status, retryToken])

  const storyIndexError =
    storyIndexQ.error instanceof Error ? storyIndexQ.error.message : null

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const orderById = useMemo(() => {
    const m = new Map<string, number>()
    refs.forEach((r, i) => m.set(r.id, i))
    return m
  }, [refs])

  const titleOf = useCallback(
    (storyId: string, fallback: string): string => {
      const fromTopo = topoTitles.get(storyId)
      if (fromTopo !== undefined) return fromTopo
      if (fallback !== '' && fallback !== storyId) return fallback
      return storyId
    },
    [topoTitles],
  )

  // 命中可能上千条、几百篇，渲染比扫描贵得多：让输入框先响应，结果稍后跟上
  const deferredQuery = useDeferredValue(query)
  const searching = deferredQuery !== query
  const result = useMemo(
    () => (index !== null ? runSearch(index, deferredQuery) : null),
    [index, deferredQuery],
  )
  // 索引只存哨兵/原始名，展示前统一换成玩家当前取名，筛选与统计都按展示名走
  const labelled = useMemo(
    () => relabelPlayerSpeaker(result?.hits ?? [], speakersQ.data, playerName),
    [result, speakersQ.data, playerName],
  )
  const facets = useMemo(() => computeFacets(labelled, titleOf), [labelled, titleOf])
  const hits = useMemo(() => filterHits(labelled, filters), [labelled, filters])
  const groups = useMemo(
    () => groupHits(hits, titleOf, (id) => orderById.get(id) ?? Number.MAX_SAFE_INTEGER),
    [hits, titleOf, orderById],
  )
  const filtering = hasFilters(filters)

  // 结果行时间：年份（本条推到 → 章节时代）与日期/时钟（本条推到 → 关卡时间）各取一份，都没有就说未知
  const timeOf = useCallback(
    (d: SearchDoc): string => {
      const era = d.era !== '' ? d.era : (topoMeta.eras.get(d.storyId) ?? '')
      const stamp = d.time !== '' ? d.time : (topoMeta.times.get(d.storyId) ?? '')
      if (era === '') return stamp !== '' ? stamp : '??:??'
      return stamp === '' ? era : era + ' ' + stamp
    },
    [topoMeta],
  )

  const updateQuery = (v: string): void => {
    // 换关键词等于换一次检索，旧的二次筛选不再有意义（选项也整套换掉）
    setQuery(v)
    setFilters(EMPTY_FILTERS)
    setExpanded(new Set())
  }
  const updateFilters = (patch: Partial<ResultFilters>): void => {
    setFilters((f) => ({ ...f, ...patch }))
    setExpanded(new Set())
  }
  const shownIds = useMemo(() => groups.map((g) => g.storyId), [groups])
  const allExpanded = shownIds.length > 0 && shownIds.every((id) => expanded.has(id))
  const toggleAll = (): void => {
    setExpanded(allExpanded ? new Set() : new Set(shownIds))
  }
  const toggleGroup = (storyId: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(storyId)) next.delete(storyId)
      else next.add(storyId)
      return next
    })
  }
  const openHit = (d: SearchDoc): void => {
    navigate('/reader?story=' + d.storyId + '&at=' + d.beatIdx)
  }

  if (status !== 'ready') return <NeedSource error={error} status={status} title={pageTitle('/search')} />

  return (
    <div className="space-y-4">
      <PageBanner title={pageTitle('/search')} />
      <GamePanel className="p-4">
        {/* 查询输入 */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') updateQuery('')
              }}
              placeholder="搜索台词 / 选项 / 内心独白 / 场景…"
              className="w-full rounded-pill border border-ss-card-border bg-ss-tint px-4 py-2 text-sm text-ss-ink outline-none placeholder:text-ss-ink-faint focus:border-ss-primary"
            />
            {query !== '' && (
              <button
                type="button"
                onClick={() => updateQuery('')}
                aria-label="清空关键词"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-ss-ink-faint hover:text-ss-ink"
              >
                ✕
              </button>
            )}
          </div>
          <ToggleGroup
            type="single"
            value={mode}
            onValueChange={(v) => {
              if (v !== '') setMode(v as ViewMode)
            }}
            className="h-[38px] shrink-0 gap-1 rounded-pill bg-ss-tint p-1"
          >
            <ToggleGroupItem value="rendered" className="h-[30px] px-3 text-xs">
              渲染文
            </ToggleGroupItem>
            <ToggleGroupItem value="raw" className="h-[30px] px-3 text-xs">
              原文
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        {/* 二次筛选：选项都取自当前命中集 */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <Combobox
            values={filters.categories}
            onChange={(v) => updateFilters({ categories: v })}
            placeholder="全部分类"
            options={facets.categories.map((c) => ({
              value: c.name,
              label: categoryLabel(c.name) + ' (' + c.count + ')',
            }))}
          />
          <Combobox
            values={filters.speakers}
            onChange={(v) => updateFilters({ speakers: v })}
            placeholder="全部说话人"
            options={facets.speakers.map((s) => ({ value: s.name, label: s.name + ' (' + s.count + ')' }))}
          />
          <Combobox
            values={filters.storyIds}
            onChange={(v) => updateFilters({ storyIds: v })}
            placeholder="全部篇目"
            options={facets.stories.map((s) => ({
              value: s.storyId,
              label: s.title + ' (' + s.count + ')',
            }))}
          />
          {filtering && (
            <button
              type="button"
              onClick={() => updateFilters(EMPTY_FILTERS)}
              className="rounded-pill px-2 py-1 font-semibold text-ss-ink-soft hover:bg-ss-tint-deep"
            >
              清除筛选
            </button>
          )}
          {groups.length > 0 && (
            <button
              type="button"
              onClick={toggleAll}
              className="rounded-pill px-2 py-1 font-semibold text-ss-ink-soft hover:bg-ss-tint-deep"
            >
              {allExpanded ? '全部收起' : '全部展开'}
            </button>
          )}
          {searching && <span className="text-ss-ink-faint">检索中…</span>}
          {result !== null && result.total > 0 && (
            <span className="ml-auto text-ss-ink-faint">
              共 {result.total} 条命中 · {groupCountLabel(facets.stories.length)}
              {filtering && '（筛选后 ' + hits.length + ' 条 · ' + groupCountLabel(groups.length) + '）'}
            </span>
          )}
        </div>

        {/* 索引进度 */}
        {progress !== null && (
          <div className="mt-3">
            <p className="mb-1 text-xs text-ss-ink-soft">
              正在建立索引… {progress.done}/{progress.total} 篇
            </p>
            <Progress value={progress.total > 0 ? (progress.done / progress.total) * 100 : 0} />
          </div>
        )}
      </GamePanel>

      {/* 结果：按篇目归组，篇目内按剧情顺序；命中篇目不限条数，靠「每篇露 3 条 + 折叠」控量 */}
      {groups.map((g) => (
        <StoryGroupPanel
          key={g.storyId}
          group={g}
          mode={mode}
          query={deferredQuery}
          playerName={playerName}
          timeOf={timeOf}
          expanded={expanded.has(g.storyId)}
          onToggle={() => toggleGroup(g.storyId)}
          onOpenStory={() => navigate('/reader?story=' + g.storyId)}
          onOpenHit={openHit}
        />
      ))}

      {result !== null && deferredQuery.trim() !== '' && result.total === 0 && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">没有命中的内容，换个说法试试。</GamePanel>
      )}
      {result !== null && result.total > 0 && hits.length === 0 && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">当前筛选下没有命中，放宽条件或清除筛选。</GamePanel>
      )}
      {result === null && progress === null && indexError === null && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          {storyIndexQ.isLoading
            ? '正在载入篇目索引…'
            : refs.length === 0
              ? (storyIndexError ?? '数据包没有可检索的篇目。')
              : '索引导入中，稍候即可检索。'}
        </GamePanel>
      )}
      {indexError !== null && (
        <GamePanel className="p-6">
          <p className="text-sm font-bold text-ss-danger">检索索引建立失败</p>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-card bg-ss-tint p-3 font-mono text-xs leading-relaxed text-ss-ink">
            {indexError}
          </pre>
          <button
            type="button"
            onClick={() => setRetryToken((n) => n + 1)}
            className="mt-3 rounded-pill bg-ss-primary px-4 py-1.5 text-xs font-semibold text-white"
          >
            重新建立索引
          </button>
        </GamePanel>
      )}
      {result !== null && deferredQuery.trim() === '' && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          输入关键词开始检索：台词、选项、内心独白、场景标题（时间/地点）都在索引里；命中的句子按篇目归组，点句可跳到原文位置，行尾是向上推到的时间。
        </GamePanel>
      )}
    </div>
  )
}

function groupCountLabel(n: number): string {
  return n + ' 篇'
}

/** 一个篇目的命中卡片：标题行 + 前几条命中，其余折叠。 */
function StoryGroupPanel(props: {
  group: StoryGroup
  mode: ViewMode
  query: string
  playerName: string
  /** 行尾时间：本条标注 → 本篇关卡时间 → 未知 */
  timeOf: (d: SearchDoc) => string
  expanded: boolean
  onToggle: () => void
  onOpenStory: () => void
  onOpenHit: (d: SearchDoc) => void
}) {
  const g = props.group
  const rows = props.expanded ? g.hits : g.hits.slice(0, PREVIEW_ROWS)
  const rest = g.hits.length - rows.length
  return (
    <GamePanel className="overflow-hidden p-0">
      <div className="flex items-center gap-2 border-b border-ss-card-border px-4 py-2">
        <button
          type="button"
          onClick={props.onOpenStory}
          title={g.storyId}
          className="min-w-0 truncate text-left text-sm font-semibold text-ss-primary hover:underline"
        >
          {g.title}
        </button>
        <Badge variant="outline">{categoryLabel(g.category)}</Badge>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {g.hits.length > 1 && (
            <span className="text-xs text-ss-ink-faint">命中 {g.hits.length} 条</span>
          )}
          <span className="font-mono text-xs text-ss-ink-faint/80">{g.storyId}</span>
        </span>
      </div>
      <ul className="divide-y divide-ss-row-line">
        {rows.map((d, i) => {
          // 场景行没有说话人，左侧标「场景」；与旁白同为弱化样式（不是人物在说话）
          const label = docLabel(d)
          const muted = d.speaker === '' || d.kind === 'scene'
          const time = props.timeOf(d)
          return (
            <li key={d.storyId + ':' + d.beatIdx + ':' + i}>
              <button
                type="button"
                onClick={() => props.onOpenHit(d)}
                className="flex w-full items-start gap-3 px-4 py-2 text-left transition-colors hover:bg-ss-tint"
              >
                <span
                  className={
                    muted
                      ? 'w-20 shrink-0 truncate pt-0.5 text-xs text-ss-ink-faint'
                      : 'w-20 shrink-0 truncate pt-0.5 text-xs font-medium text-ss-ink-strong'
                  }
                >
                  {label}
                </span>
                <span className="line-clamp-2 min-w-0 flex-1 font-story text-sm leading-relaxed text-ss-ink">
                  <SnippetRow doc={d} mode={props.mode} query={props.query} playerName={props.playerName} />
                </span>
                <span
                  title={"时间：" + time}
                  className="shrink-0 pt-0.5 text-right text-xs whitespace-nowrap text-ss-ink-faint/80 tabular-nums"
                >
                  {time}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {rest > 0 && (
        <button
          type="button"
          onClick={props.onToggle}
          className="block w-full px-4 py-2 text-left text-xs font-semibold text-ss-primary hover:bg-ss-tint"
        >
          展开全部 {g.hits.length} 条
        </button>
      )}
      {rest === 0 && props.expanded && (
        <button
          type="button"
          onClick={props.onToggle}
          className="block w-full px-4 py-2 text-left text-xs font-semibold text-ss-ink-soft hover:bg-ss-tint"
        >
          收起
        </button>
      )}
    </GamePanel>
  )
}

/** 一行命中：长句只截命中附近，短句按所选视图整句渲染。 */
function SnippetRow(props: { doc: SearchDoc; mode: ViewMode; query: string; playerName: string }) {
  const d = props.doc
  // 命中版本优先：搜男主台词就展示男主那句，不显示当前性别偏好的版本
  const raw = matchedText(d, props.query)
  const snip = snippetFor(d, props.query, props.mode)
  if (snip !== null) {
    return (
      <span className={props.mode === 'raw' ? 'break-all text-ss-ink-soft' : undefined}>
        {snip.lead && '…'}
        <Highlight text={snip.text} query={props.query} />
        {snip.tail && '…'}
      </span>
    )
  }
  if (props.mode === 'rendered') {
    // 列表用紧凑排法：合并换行、不按 <size=> 放大，一篇里的演出排版留给阅读器
    return <MarkupText raw={raw} playerName={props.playerName} highlight={props.query} compact />
  }
  return (
    <span className="break-all text-ss-ink-soft">
      <Highlight text={raw} query={props.query} />
    </span>
  )
}

/** 原文模式的命中高亮（渲染模式的高亮在 MarkupText 里按文本节点做）。 */
function Highlight(props: { text: string; query: string }) {
  const q = props.query.trim()
  if (q === '') return <>{props.text}</>
  const lower = props.text.toLowerCase()
  const ql = q.toLowerCase()
  const parts: Array<{ t: string; hit: boolean }> = []
  let pos = 0
  for (;;) {
    const at = lower.indexOf(ql, pos)
    if (at < 0) {
      parts.push({ t: props.text.slice(pos), hit: false })
      break
    }
    if (at > pos) parts.push({ t: props.text.slice(pos, at), hit: false })
    parts.push({ t: props.text.slice(at, at + q.length), hit: true })
    pos = at + q.length
  }
  return (
    <>
      {parts.map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-[3px] bg-ss-cyan/30 px-0.5 text-ss-primary-ink">
            {p.t}
          </mark>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </>
  )
}
