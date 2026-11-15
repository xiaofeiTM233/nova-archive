// 映射页：一张页面三个 Tab。
// 「AvgCharacter」是角色 id → 显示名的原表映射，附后缀 / 复用关系 / 名牌底色 / 资源版本；「章节」是章 id → 章名/副题（以及纪元），并挂该章的篇目列表；「魔术字」是引擎台词里的魔术字 / 占位符 / 富文本标签对照表。
// 每个 Tab 各带一个搜索框（状态互不干扰）：映射表条目多（角色 600+），搜索是主要用法。
import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight } from 'lucide-react'

import { pageTitle } from '@/app/nav-items'
import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { PillTabs } from '@/core/ui/primitives/pill-tabs'
import { NeedSource } from '@/core/ui/primitives/need-source'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { filterAvgCharacterRows, filterChapterRows, type ChapterRow } from './mapping-data'
import { filterMarkupMappings, MARKUP_MAPPINGS } from './markup-data'
import { Dash, MappingRow, MappingTable, Mono } from './mapping-table'
import { useAvgCharacterData, useChapterRows } from './useMapping'

type MappingTab = 'character' | 'chapter' | 'markup'

export function MappingPage() {
  const [tab, setTab] = useState<MappingTab>('character')
  return (
    <div className="space-y-6">
      <PageBanner title={pageTitle('/mapping')} />
      <div className="flex flex-wrap gap-2">
        <PillTabs
          items={[
            { value: 'character', label: 'AvgCharacter' },
            { value: 'chapter', label: '章节' },
            { value: 'markup', label: '魔术字' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === 'character' ? <AvgCharacterPanel /> : tab === 'chapter' ? <ChapterPanel /> : <MarkupPanel />}
    </div>
  )
}

// Tab 3：魔术字
function MarkupPanel() {
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)

  const rows = useMemo(() => filterMarkupMappings(MARKUP_MAPPINGS, deferred), [deferred])

  return (
    <div className="space-y-3">
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="搜索标记 / 引擎含义 / 本项目处理…"
        count={rows.length}
        total={MARKUP_MAPPINGS.length}
      />
      <MappingTable
        label="魔术字映射"
        head={['类别', '标记', '引擎含义', '本项目处理']}
        track="minmax(0,0.7fr) minmax(0,1.3fr) minmax(0,2.2fr) minmax(0,1.4fr)"
      >
        {rows.map((r) => (
          <MappingRow
            key={`${r.group}-${r.mark}`}
            cells={[
              <span className="text-xs text-ss-ink-faint">{r.group}</span>,
              <Mono>{r.mark}</Mono>,
              r.meaning,
              r.reader,
            ]}
          />
        ))}
      </MappingTable>
    </div>
  )
}

// Tab 1：AvgCharacter
function AvgCharacterPanel() {
  const { data, isLoading, error } = useAvgCharacterData()
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)

  const all = useMemo(() => data?.rows ?? [], [data])
  const rows = useMemo(() => filterAvgCharacterRows(all, deferred), [all, deferred])

  if (error !== null) {
    return (
      <GamePanel className="p-6 text-center">
        <p className="text-sm text-ss-danger">{error}</p>
      </GamePanel>
    )
  }

  return (
    <div className="space-y-4">
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="搜索角色 id / 名字 / 后缀 / 复用目标…"
        count={rows.length}
        total={all.length}
      />
      {data?.raw === false && (
        <p className="text-xs text-ss-ink-faint">该数据包不含 AvgCharacter 原表，当前为说话人名字表。</p>
      )}
      <MappingTable
        label="AvgCharacter 映射"
        head={['ID', '名称', '后缀', '复用', '名牌', '版本']}
        track="minmax(0,1.2fr) minmax(0,1fr) minmax(0,0.6fr) minmax(0,1.3fr) minmax(0,0.9fr) minmax(0,0.5fr)"
      >
        {rows.map((r) => (
          <MappingRow
            key={r.id}
            cells={[
              <Mono>{r.id}</Mono>,
              r.hidden ? <Dash /> : r.name,
              r.surfix ?? <Dash />,
              r.reuse === undefined ? (
                <Dash />
              ) : (
                <span className="flex min-w-0 flex-col">
                  <Mono>{r.reuse}</Mono>
                  {r.reuseName !== undefined && (
                    <span className="truncate text-xs text-ss-ink-faint">{r.reuseName}</span>
                  )}
                </span>
              ),
              r.nameBgColor === undefined ? (
                <Dash />
              ) : (
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-3 shrink-0 rounded-sm ring-1 ring-black/20"
                    style={{ backgroundColor: r.nameBgColor }}
                    aria-hidden
                  />
                  <Mono>{r.nameBgColor}</Mono>
                </span>
              ),
              r.ver ?? <Dash />,
            ]}
          />
        ))}
      </MappingTable>
      {isLoading && <p className="text-xs text-ss-ink-faint">加载中…</p>}
    </div>
  )
}

// Tab 2：章节
function ChapterPanel() {
  const status = useDataSourceStore((s) => s.status)
  const storeError = useDataSourceStore((s) => s.error)
  const { rows, isLoading, error } = useChapterRows()
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())

  const filtered = useMemo(() => filterChapterRows(rows, deferred), [rows, deferred])

  if (status !== 'ready') {
    return <NeedSource error={storeError} status={status} />
  }
  if (error !== null) {
    return (
      <GamePanel className="p-6 text-center">
        <p className="text-sm text-ss-danger">{error}</p>
      </GamePanel>
    )
  }

  const toggle = (key: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="space-y-4">
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="搜索章 id / 章名 / 副题 / 篇目…"
        count={filtered.length}
        total={rows.length}
      />
      <MappingTable
        label="章节映射"
        head={['体系', '章 ID', '表键', '章名', '副题', '纪元', '篇目']}
        track="minmax(0,0.6fr) minmax(0,0.7fr) minmax(0,1.1fr) minmax(0,1fr) minmax(0,1.6fr) minmax(0,0.9fr) minmax(0,0.6fr)"
      >
        {filtered.map((row) => (
          <ChapterRows
            key={row.system + ':' + row.id}
            row={row}
            expanded={expanded.has(row.system + ':' + row.id)}
            onToggle={() => toggle(row.system + ':' + row.id)}
          />
        ))}
      </MappingTable>
      {isLoading && <p className="text-xs text-ss-ink-faint">加载中…</p>}
    </div>
  )
}

// 一章：主行 + 展开后的篇目明细行。
function ChapterRows(props: {
  row: ChapterRow
  expanded: boolean
  onToggle: () => void
}) {
  const { row } = props
  const count = row.stories.length
  return (
    <>
      <MappingRow
        cells={[
          <span className="text-xs text-ss-ink-soft">{row.system}</span>,
          <Mono>{row.id}</Mono>,
          <Mono className="text-xs text-ss-ink-faint">{row.tableKey}</Mono>,
          <span className="truncate">{row.title}</span>,
          row.subtitle === undefined ? <Dash /> : <span className="truncate">{row.subtitle}</span>,
          row.era === undefined ? <Dash /> : <span className="truncate text-xs">{row.era}</span>,
          count === 0 ? (
            <Dash />
          ) : (
            <button
              type="button"
              onClick={props.onToggle}
              aria-expanded={props.expanded}
              className="inline-flex items-center gap-1 text-xs text-ss-primary hover:underline"
            >
              {props.expanded ? (
                <ChevronDown className="size-3.5" aria-hidden />
              ) : (
                <ChevronRight className="size-3.5" aria-hidden />
              )}
              {count} 篇
            </button>
          ),
        ]}
      />
      {props.expanded && (
        <MappingRow span cells={[storyList(row)]} />
      )}
    </>
  )
}

// 展开后的篇目清单（id + 标题，标题链到阅读器）。
function storyList(row: ChapterRow) {
  if (row.stories.length === 0) return <Dash />
  return (
    <ul className="space-y-1 py-1">
      {row.stories.map((s) => (
        <li key={s.id} className="flex min-w-0 flex-wrap items-baseline gap-2">
          <Mono className="shrink-0">{s.id}</Mono>
          <Link
            to={`/reader?story=${encodeURIComponent(s.id)}`}
            className="min-w-0 truncate text-sm text-ss-ink hover:text-ss-primary hover:underline"
          >
            {s.title}
          </Link>
        </li>
      ))}
    </ul>
  )
}

// 搜索框：左侧输入，右侧显示命中数 / 总数。
function SearchField(props: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  count: number
  total: number
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-game border border-ss-card-border bg-white px-3 py-2">
      <input
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        aria-label={props.placeholder}
        className="w-full min-w-0 flex-1 rounded-pill border border-ss-card-border bg-ss-tint px-4 py-2 text-sm text-ss-ink outline-none placeholder:text-ss-ink-faint focus:border-ss-primary"
      />
      <span className="shrink-0 text-xs text-ss-ink-faint">
        {props.count} / {props.total}
      </span>
    </div>
  )
}
