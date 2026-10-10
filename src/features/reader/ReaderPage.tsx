import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { MarkupText } from '@/core/ui/primitives/markup-text'
import { NeedSource } from '@/features/library/LibraryPage'
import { useSpeakers, useStory, useStoryIndex } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useReaderStore } from '@/core/store/readerStore'
import { extractBeats } from '@/core/passes/beats'

// __RP2__
export function ReaderPage() {
  const [params] = useSearchParams()
  const storyId = params.get('story')
  const storyIndexData = useStoryIndex().data
  const ref = useMemo(
    () => (storyIndexData ?? []).find((r) => r.id === storyId) ?? null,
    [storyIndexData, storyId],
  )
  const storyQuery = useStory(ref)
  const story = storyQuery.data
  const speakersQ = useSpeakers()
  const speakers = useMemo(() => speakersQ.data?.names ?? {}, [speakersQ.data])
  const playerName =
    useReaderStore((s) => (s.playerName !== '' ? s.playerName : undefined)) ??
    speakersQ.data?.player?.defaultName ??
    '主角'
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const progress = useReaderStore((s) => s.progress)
  const saved = storyId !== null ? progress[storyId] : undefined

  const ft = useMemo(
    () => (story !== undefined ? extractBeats(story.commands, { speakers }) : null),
    [story, speakers],
  )
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const restored = useRef(false)
  const programmatic = useRef(false)
  const lastSave = useRef({ t: 0, y: -1 })
  const [flash, setFlash] = useState<number | null>(null)

  // 检索跳转：?at=beatIdx → 滚动到该句并闪烁高亮（优先于进度恢复）
  const at = useMemo(() => {
    const a = params.get('at')
    return a !== null && /^\d+$/.test(a) ? Number(a) : null
  }, [params])

  // 恢复上次阅读位置
  useEffect(() => {
    if (ft === null || restored.current || at !== null) return
    restored.current = true
    const el = scrollRef.current
    if (el !== null && saved !== undefined && saved.idx > 0) {
      programmatic.current = true
      el.scrollTop = saved.idx
      window.setTimeout(() => {
        programmatic.current = false
      }, 200)
    }
  }, [ft, saved, at])

  useEffect(() => {
    if (ft === null || at === null) return
    restored.current = true
    const t = window.setTimeout(() => {
      const el = document.getElementById('beat-' + String(at))
      if (el !== null) {
        programmatic.current = true
        el.scrollIntoView({ block: 'center' })
        window.setTimeout(() => {
          programmatic.current = false
        }, 300)
        setFlash(at)
        window.setTimeout(() => setFlash(null), 2400)
      }
    }, 80)
    return () => window.clearTimeout(t)
  }, [ft, at])

  const onScroll = (): void => {
    const el = scrollRef.current
    if (el === null || storyId === null || programmatic.current) return
    const y = Math.round(el.scrollTop)
    const now = Date.now()
    // 节流：400ms 内且位移小于 48px 不落盘，避免滚动时高频写存与整页重渲染
    if (now - lastSave.current.t < 400 && Math.abs(y - lastSave.current.y) < 48) return
    lastSave.current = { t: now, y }
    useReaderStore.getState().saveProgress(storyId, {
      idx: y,
      picks: {},
      updatedAt: now,
    })
  }

  if (status !== 'ready') return <NeedSource error={error} status={status} />
  if (storyQuery.error !== null) {
    return (
      <GamePanel className="p-6">
        <p className="text-sm font-bold text-ss-danger">篇目加载失败</p>
        <pre className="mt-2 whitespace-pre-wrap rounded-card bg-ss-tint p-3 font-mono text-xs text-ss-ink">
          {storyQuery.error.message}
        </pre>
        <p className="mt-2 text-xs text-ss-ink-faint">
          若为「数据校验失败」，请检查数据包该篇 JSON 是否符合 docs/data-model.md 契约。
        </p>
      </GamePanel>
    )
  }
  if (ref === null) {
    return (
      <GamePanel className="p-6 text-sm text-ss-ink-soft">
        未选择篇目，请从档案库进入。
      </GamePanel>
    )
  }
// __RP3__
  return (
    <div className="space-y-4">
      <PageBanner title={story?.title || ref.title}>
        <Link
          to={'/branch?story=' + encodeURIComponent(ref.id)}
          className="rounded-pill bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
        >
          分支拓扑 ↗
        </Link>
      </PageBanner>

      {/* 卡片一：剧情信息（基本信息 + 官方概要） */}
      <section className="overflow-hidden rounded-game border border-ss-card-border bg-white shadow-game">
        <header className="border-b border-ss-row-line bg-ss-tint px-5 py-2.5">
          <h2 className="text-sm font-bold text-ss-ink-strong">剧情信息</h2>
        </header>
        <div className="space-y-2 px-5 py-4 text-sm">
          <div className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-3">
            <Kv k="所属分类" v={ref.category} />
            <Kv k="篇目编号" v={ref.orderLabel ?? '-'} />
            <Kv k="剧本形态" v={story?.entry ?? ref.entry} />
            <Kv k="剧本 ID" v={story?.id ?? ref.id} mono />
            {story?.meta?.episodeId !== undefined && <Kv k="集数代号" v={story.meta.episodeId} mono />}
            <Kv k="命令规模" v={(story?.commands.length ?? ref.commandCount ?? 0) + ' 条'} mono />
          </div>
          {story !== undefined && story.summary !== '' && (
            <div className="pt-1">
              <p className="mb-1 text-xs text-ss-ink-faint">官方跳过概要</p>
              <blockquote className="rounded-r-game border-l-4 border-ss-cyan bg-ss-tint px-4 py-3 font-story text-sm leading-loose text-ss-ink">
                <MarkupText raw={story.summary} playerName={playerName} />
              </blockquote>
            </div>
          )}
        </div>
      </section>

      {/* 卡片二：剧情记录（青色标题栏 + 台词卡流） */}
      <section className="overflow-hidden rounded-game border border-ss-card-border bg-white shadow-game">
        <header className="flex items-center justify-between bg-gradient-to-r from-ss-cyan to-ss-cyan-deep px-5 py-2.5">
          <h2 className="text-sm font-bold tracking-wide text-white">📍 剧情记录</h2>
          <span className="text-xs text-white/85">
            {ft !== null ? ft.beats.length + ' 句' : ''}
          </span>
        </header>
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="max-h-[42rem] space-y-2 overflow-auto bg-ss-tint/80 p-3"
        >
          {ft === null && <p className="p-4 text-sm text-ss-ink-soft">加载中…</p>}
          {ft !== null && ft.meta.title !== '' && (
            <p className="rounded-card bg-white px-4 py-2 text-center text-sm font-bold text-ss-primary-ink shadow-game">
              {ft.meta.episode} {ft.meta.title}
            </p>
          )}
          {ft !== null &&
            ft.beats.map((b, i) => (
              <div
                key={i}
                id={'beat-' + String(i)}
                className={
                  'rounded-card transition-shadow ' +
                  (flash === i ? 'ring-2 ring-ss-cyan shadow-pop' : '')
                }
              >
                <BeatCard b={b} playerName={playerName} />
              </div>
            ))}
          {ft !== null && ft.beats.length === 0 && (
            <p className="p-4 text-sm text-ss-ink-soft">本篇没有可读台词。</p>
          )}
        </div>
        <footer className="border-t border-ss-row-line bg-white px-5 py-2 text-xs text-ss-ink-faint">
          阅读位置已自动记忆 · 主角名可在「设置 → 阅读偏好」修改（替换 ==PLAYER_NAME==）
        </footer>
      </section>
    </div>
  )
}
// __RP4__
function Kv(props: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-20 shrink-0 text-xs text-ss-ink-soft">{props.k}</span>
      <span
        className={
          props.mono === true
            ? 'rounded-[3px] border border-ss-row-line bg-ss-tint px-1.5 py-0.5 font-mono text-xs text-ss-ink'
            : 'text-sm text-ss-ink-strong'
        }
      >
        {props.v}
      </span>
    </div>
  )
}

// __RP5__
/** 行内小标签（对齐参考站 .line .tag：细边框 + 浅底 + 极小字）。 */
function LineTag(props: { text: string }) {
  return (
    <span className="rounded-[3px] border border-ss-row-line bg-ss-tint px-[4px] align-middle text-[10px] font-medium leading-[15px] text-ss-ink-soft">
      {props.text}
    </span>
  )
}

const BeatCard = memo(function BeatCard(props: {
  b: ReturnType<typeof extractBeats>['beats'][number]
  playerName: string
}) {
  const b = props.b
  if (b.k === 'talk') {
    const tags: string[] = []
    if (b.thought) tags.push('心声')
    if (b.channel === 'msg') tags.push('短信')
    if (b.sticker) tags.push('表情')
    return (
      <div className="rounded-card bg-white px-4 py-3 shadow-game animate-fade-in">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <span
            className={'text-sm font-bold ' + (b.thought ? 'text-ss-ink-soft' : 'text-ss-primary')}
          >
            {b.speaker}
          </span>
          {tags.map((t) => (
            <LineTag key={t} text={t} />
          ))}
        </div>
        <p className="whitespace-pre-wrap font-story text-[15px] leading-loose text-ss-ink">
          <MarkupText raw={b.sticker ? '［表情］' : b.text} playerName={props.playerName} />
        </p>
      </div>
    )
  }
  if (b.k === 'bubble') {
    return (
      <div className="rounded-card bg-white px-4 py-3 shadow-game animate-fade-in">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold text-ss-primary">{b.speaker}</span>
          <LineTag text="气泡" />
        </div>
        <p className="whitespace-pre-wrap font-story text-[15px] leading-loose text-ss-ink">
          <MarkupText raw={b.text} playerName={props.playerName} />
        </p>
      </div>
    )
  }
  if (b.k === 'choice') {
    return (
      <div className="rounded-card border border-ss-card-border bg-white p-3.5 shadow-game">
        {b.prompt !== '' && (
          <p className="mb-2 border-l-4 border-ss-primary pl-2.5 text-sm font-bold text-ss-primary-ink">
            {b.prompt}
          </p>
        )}
        <div className="space-y-1.5">
          {b.options.map((o, oi) => (
            <div
              key={oi}
              className="flex items-center justify-between gap-2 rounded-card border border-ss-card-border bg-ss-tint px-3.5 py-2"
            >
              <span className="text-sm text-ss-ink">
                {o.title}
                {o.desc !== '' && <span className="ml-2 text-xs text-ss-ink-faint">{o.desc}</span>}
              </span>
              {b.options.length > 1 && <LineTag text={'选项 ' + String(oi + 1)} />}
            </div>
          ))}
        </div>
      </div>
    )
  }
// __RP6__
  if (b.k === 'branch_open') {
    return (
      <p className="rounded-r-pill border-l-4 border-ss-cyan bg-white px-3 py-1.5 text-xs font-bold text-ss-cyan-deep shadow-game">
        分支 ▸ {b.option}
      </p>
    )
  }
  if (b.k === 'merge') {
    return (
      <p className="rounded-pill bg-ss-tint-deep px-3 py-1 text-center text-xs text-ss-ink-soft">
        合流 · 走过 {b.count} 个分支{b.silent.length > 0 ? ' · 未选：' + b.silent.join('、') : ''}
      </p>
    )
  }
  if (b.k === 'scene') {
    return (
      <p className="rounded-pill bg-white px-4 py-1.5 text-center text-xs text-ss-ink-soft shadow-game">
        场景 · {[b.time, b.date, b.place].filter(Boolean).join(' · ')}
      </p>
    )
  }
  return <p className="py-1 text-center text-xs text-ss-ink-faint">— 分段 {b.no} —</p>
})
