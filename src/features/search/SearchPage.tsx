import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { NeedSource } from '@/features/library/LibraryPage'
import { useSpeakers, useStoryIndex } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { buildSearchIndex, runSearch, type SearchFilters, type SearchIndex } from './searchIndex'

// __SP2__
export function SearchPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const source = useDataSourceStore((s) => s.activeSource)
  const navigate = useNavigate()

  const storyIndexQ = useStoryIndex()
  const refs = storyIndexQ.data ?? []
  const speakersQ = useSpeakers()
  const speakerNames = useMemo(() => speakersQ.data?.names ?? {}, [speakersQ.data])

  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<SearchFilters>({ category: '', speaker: '' })
  const inputRef = useRef<HTMLInputElement | null>(null)

  // 会话内只建一次；数据源/说话人表变化时重建（延时到宏任务，避免同步 setState）
  useEffect(() => {
    if (status !== 'ready' || source === null || refs.length === 0) return
    let alive = true
    const t = window.setTimeout(() => {
      if (!alive) return
      setIndex(null)
      setProgress({ done: 0, total: refs.length })
      void buildSearchIndex(refs, (r) => source.getStory(r), speakerNames, (done, total) => {
        if (alive) setProgress({ done, total })
      }).then((idx) => {
        if (!alive) return
        setIndex(idx)
        setProgress(null)
      })
    }, 0)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [source, refs, speakerNames, status])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const result = useMemo(
    () => (index !== null ? runSearch(index, query, filters) : null),
    [index, query, filters],
  )

  if (status !== 'ready') return <NeedSource error={error} status={status} />

  return (
    <div className="space-y-4">
      <PageBanner title="全文检索" />
      <GamePanel className="p-4">
        {/* 查询输入 */}
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索任意台词 / 选项文案…"
            className="min-w-0 flex-1 rounded-pill border border-ss-card-border bg-ss-tint px-4 py-2 text-sm text-ss-ink outline-none placeholder:text-ss-ink-faint focus:border-ss-primary"
          />
          <button
            type="button"
            onClick={() => setFilters({ category: '', speaker: '' })}
            className="rounded-pill bg-ss-tint px-3 py-2 text-xs font-semibold text-ss-ink-soft hover:bg-ss-tint-deep"
          >
            清空
          </button>
        </div>

        {/* 筛选行 */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <FilterSelect
            value={filters.category}
            onChange={(v) => setFilters((f) => ({ ...f, category: v }))}
            allLabel="全部分类"
            options={(index?.categories ?? []).map((c) => [c.name, c.name + ' (' + c.count + ')'])}
          />
          <FilterSelect
            value={filters.speaker}
            onChange={(v) => setFilters((f) => ({ ...f, speaker: v }))}
            allLabel="全部说话人"
            options={(index?.speakers.slice(0, 120) ?? []).map((s) => [s.name, s.name + ' (' + s.count + ')'])}
          />
          {result !== null && query.trim() !== '' && (
            <span className="ml-auto text-ss-ink-faint">
              共 {result.total} 条命中{result.truncated ? '，仅显示前 ' + result.hits.length + ' 条' : ''}
            </span>
          )}
        </div>

        {/* 索引进度 */}
        {progress !== null && (
          <div className="mt-3">
            <p className="mb-1 text-xs text-ss-ink-soft">
              正在建立索引… {progress.done}/{progress.total} 篇
            </p>
            <Progress
              value={progress.total > 0 ? (progress.done / progress.total) * 100 : 0}
            />
          </div>
        )}
      </GamePanel>

      {/* 结果列表 */}
      {result !== null && result.hits.length > 0 && (
        <GamePanel className="divide-y divide-ss-row-line p-0">
          {result.hits.map((h, i) => (
            <button
              key={h.storyId + ':' + h.beatIdx + ':' + i}
              type="button"
              onClick={() => navigate('/reader?story=' + h.storyId + '&at=' + h.beatIdx)}
              className="block w-full px-4 py-2.5 text-left transition-colors hover:bg-ss-tint"
            >
              <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-ss-primary">{h.storyTitle}</span>
                <Badge variant="outline">{h.category}</Badge>
                {h.speaker !== '' && <span className="font-medium text-ss-ink-strong">{h.speaker}</span>}
              </div>
              <p className="truncate font-story text-sm text-ss-ink">
                <Highlight text={h.text} query={query} />
              </p>
            </button>
          ))}
        </GamePanel>
      )}
      {result !== null && query.trim() !== '' && result.hits.length === 0 && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">没有命中的台词，换个说法试试。</GamePanel>
      )}
      {query.trim() === '' && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          输入关键词检索全部 596 篇剧情的台词与选项；点击命中跳转阅读器并定位到该句。
        </GamePanel>
      )}
    </div>
  )
}

// __SP3__
function FilterSelect(props: {
  value: string
  onChange: (v: string) => void
  allLabel: string
  options: Array<[string, string]>
}) {
  const display = props.value === '' ? 'all' : props.value
  return (
    <Select
      value={display}
      onValueChange={(v) => props.onChange(v === 'all' ? '' : v)}
    >
      <SelectTrigger className="h-8 w-auto min-w-36 rounded-pill px-3 text-xs">
        <SelectValue placeholder={props.allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{props.allLabel}</SelectItem>
        {props.options.map(([v, label]) => (
          <SelectItem key={v} value={v}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** 命中高亮（大小写不敏感的整段拆分）。 */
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
