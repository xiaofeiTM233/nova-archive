import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { RecordDialog, type RecordEntry } from '@/core/ui/primitives/record-dialog'
import { SceneHeadingCard } from '@/core/ui/primitives/scene-heading-card'
import { NeedSource } from '@/features/library/LibraryPage'
import { useSpeakers, useStory, useStoryIndex } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useReaderStore } from '@/core/store/readerStore'
import { useTypewriter } from '@/features/reader/useTypewriter'
import { computeSkipSet } from '@/core/passes/fold-animations'
import { extractBeats } from '@/core/passes/beats'
import {
  advance,
  choose as pickChoice,
  createSnapshot,
  type PlayerEvent,
  type PlayerSnapshot,
} from '@/core/player/interpreter'

// __READER2__
export function ReaderPage() {
  const [params] = useSearchParams()
  const storyId = params.get('story')
  const { storyIndex } = { storyIndex: useStoryIndex().data ?? [] }
  const ref = useMemo(() => storyIndex.find((r) => r.id === storyId) ?? null, [storyIndex, storyId])
  const storyQuery = useStory(ref)
  const story = storyQuery.data
  const speakersQ = useSpeakers()
  const speakerNames = useMemo(() => speakersQ.data?.names ?? {}, [speakersQ.data])
  const playerName = speakersQ.data?.player?.defaultName ?? '主角'
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)

  const { speed, autoDelay, progress, saveProgress, clearProgress } = useReaderStore()
  const [snap, setSnap] = useState<PlayerSnapshot>(createSnapshot)
  const [event, setEvent] = useState<PlayerEvent | null>(null)
  const [history, setHistory] = useState<RecordEntry[]>([])
  const [auto, setAuto] = useState(false)
  const [fullText, setFullText] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const backStack = useRef<PlayerSnapshot[]>([])
  const [backCount, setBackCount] = useState(0)
  const startedFor = useRef<string | null>(null)

  const skip = useMemo(() => (story ? computeSkipSet(story.commands) : new Set<number>()), [story])
  const saved = storyId !== null ? progress[storyId] : undefined

  const pushHistory = useCallback((e: PlayerEvent | null) => {
    if (e === null) return
    if (e.kind === 'talk' && e.text !== undefined) {
      setHistory((h) => [...h, { speaker: e.speaker ?? '', text: e.text ?? '' }])
    } else if (e.kind === 'scene' && e.scene !== undefined) {
      const t = [e.scene.time, e.scene.date, e.scene.place].filter(Boolean).join(' · ')
      setHistory((h) => [...h, { speaker: '场景', text: t }])
    } else if (e.kind === 'wave') {
      setHistory((h) => [...h, { speaker: '分段', text: e.waveNo ?? '' }])
    }
  }, [])

// __READER3__
  const runFrom = useCallback(
    (s: PlayerSnapshot) => {
      if (!story) return
      const { snap: ns, events } = advance(story.commands, skip, { speakers: speakerNames, playerName }, s)
      setSnap(ns)
      const e = events[0] ?? null
      setEvent(e)
      pushHistory(e)
      if (storyId !== null) {
        saveProgress(storyId, { idx: ns.idx, picks: ns.picks, updatedAt: Date.now() })
      }
    },
    [story, skip, speakerNames, playerName, storyId, pushHistory, saveProgress],
  )

  const next = useCallback(() => runFrom(snap), [runFrom, snap])
  const prev = useCallback(() => {
    const back = backStack.current.pop()
    if (back !== undefined) {
      setBackCount((c) => Math.max(0, backStack.current.length))
      setHistory((h) => h.slice(0, -1))
      runFrom(back)
    }
  }, [runFrom])

  const onChoose = useCallback(
    (i: number) => {
      if (event?.choice === undefined || story === undefined) return
      backStack.current.push(snap)
      setBackCount(backStack.current.length)
      const ns = pickChoice(story.commands, snap, event.choice.groupId, i)
      runFrom(ns)
    },
    [event, story, snap, runFrom],
  )

  const reset = useCallback(() => {
    if (storyId === null) return
    clearProgress(storyId)
    backStack.current = []
    setBackCount(0)
    setHistory([])
    setSnap(createSnapshot())
    setEvent(null)
    startedFor.current = null
  }, [storyId, clearProgress])

  // 载入故事时：有进度则续播，否则从头
  useEffect(() => {
    if (story === undefined || storyId === null) return
    if (startedFor.current === storyId) return
    startedFor.current = storyId
    const p = progress[storyId]
    const init = p !== undefined && (p.idx > 0 || Object.keys(p.picks).length > 0)
      ? { idx: p.idx, picks: { ...p.picks }, finished: false }
      : createSnapshot()
    backStack.current = []
    setHistory([])
    runFrom(init)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, storyId])

// __READER4__
  const typing = event?.kind === 'talk'
  const tw = useTypewriter(typing ? (event?.text ?? '') : '', speed)
  const blocked = typing && !tw.done

  const stepOrSkip = useCallback(() => {
    if (blocked) {
      tw.skip()
      return
    }
    if (event === null || event.kind === 'choice' || event.kind === 'end') return
    backStack.current.push(snap)
    setBackCount(backStack.current.length)
    next()
  }, [blocked, tw, event, snap, next])

  // 自动播放
  useEffect(() => {
    if (!auto || event === null || event.kind === 'choice' || event.kind === 'end' || blocked) return
    const t = window.setTimeout(() => next(), autoDelay)
    return () => window.clearTimeout(t)
  }, [auto, event, blocked, autoDelay, next])

  // 键盘：→/空格 前进，← 后退
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        stepOrSkip()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stepOrSkip, prev])

  const fullTextResult = useMemo(
    () => (fullText && story !== undefined ? extractBeats(story.commands, { speakers: speakerNames }) : null),
    [fullText, story, speakerNames],
  )

  if (status !== 'ready') return <NeedSource error={error} status={status} />

// __READER5__
  return (
    <div className="space-y-4">
      <PageBanner title={story?.title || ref?.title || '阅读器'} />
      {story === undefined ? (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          {ref === null ? '未选择篇目，请从档案库进入。' : '加载中…'}
        </GamePanel>
      ) : (
        <>
          <GamePanel>
            <GamePanelHeader>
              <GamePanelTitle>关卡信息</GamePanelTitle>
              <span className="text-xs text-ss-ink-faint">
                {story.commands.length} 条命令 · {ref?.hasBranch === true ? '含分支' : '无分支'}
              </span>
            </GamePanelHeader>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 p-4 text-sm sm:grid-cols-3">
              <Kv k="分类" v={ref?.category ?? story.category} />
              <Kv k="编号" v={ref?.orderLabel ?? '-'} />
              <Kv k="形态" v={story.entry} />
              <Kv k="剧本" v={story.id} mono />
              <Kv k="话数" v={story.meta?.episodeId ?? '-'} mono />
              <Kv k="概要" v={story.meta?.episodeId !== undefined ? '见下方' : '-'} />
            </div>
            {story.summary !== '' && (
              <p className="mx-4 mb-4 rounded-game border-l-4 border-ss-cyan bg-ss-tint px-4 py-2.5 text-sm leading-relaxed text-ss-ink">
                {story.summary}
              </p>
            )}
          </GamePanel>

          {fullText ? (
            <GamePanel>
              <GamePanelHeader>
                <GamePanelTitle>全文模式（含全部分支）</GamePanelTitle>
                <button
                  type="button"
                  className="text-xs text-ss-primary hover:underline"
                  onClick={() => setFullText(false)}
                >
                  返回播放模式
                </button>
              </GamePanelHeader>
              <FullTextList result={fullTextResult} onJumpChoice={(idx) => {
                setFullText(false)
                setSnap({ idx, picks: {}, finished: false })
                setEvent(null)
                startedFor.current = null
              }} />
            </GamePanel>
          ) : (
            <>
              <div
                className="relative h-80 cursor-pointer overflow-hidden rounded-game border border-white/15 shadow-pop"
                onClick={stepOrSkip}
              >
                <StageBody event={event} tw={tw} onPick={onChoose} />
              </div>
// __READER6__
              <div className="flex flex-wrap items-center gap-2">
                <Ctl onClick={prev} disabled={backCount === 0}>◀ 上一句</Ctl>
                <Ctl onClick={stepOrSkip} disabled={event?.kind === 'choice' || event?.kind === 'end'}>
                  {blocked ? '跳过打字 ▸▸' : '下一句 ▶'}
                </Ctl>
                <Ctl onClick={() => setAuto((a) => !a)} active={auto}>
                  {auto ? '⏸ 暂停自动' : '▶ 自动播放'}
                </Ctl>
                <select
                  className="rounded-pill border border-ss-card-border bg-white px-3 py-1.5 text-xs text-ss-ink"
                  value={speed}
                  onChange={(e) => useReaderStore.getState().setSpeed(Number(e.target.value))}
                >
                  {[0.5, 1, 2, 4].map((s) => (
                    <option key={s} value={s}>{s}x 速度</option>
                  ))}
                </select>
                <Ctl onClick={() => setFullText(true)}>📄 全文模式</Ctl>
                <Ctl onClick={() => setShowHistory(true)}>🕘 历史 ({history.length})</Ctl>
                <Ctl onClick={reset}>↺ 从头开始</Ctl>
                {saved !== undefined && (
                  <span className="text-xs text-ss-ink-faint">已自动保存进度</span>
                )}
              </div>
            </>
          )}
        </>
      )}

      {showHistory && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-ss-deep/60 p-4" onClick={() => setShowHistory(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl">
            <RecordDialog
              title="对话记录"
              entries={history.length > 0 ? history : [{ speaker: '提示', text: '还没有播放内容。' }]}
              footer="点击空白处关闭"
            />
          </div>
        </div>
      )}
    </div>
  )
}

// __READER7__
function Kv(props: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="shrink-0 text-xs text-ss-ink-faint">{props.k}</span>
      <span className={props.mono === true ? 'font-mono text-xs text-ss-ink' : 'text-ss-ink'}>{props.v}</span>
    </div>
  )
}

function Ctl(props: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  active?: boolean
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className={
        'rounded-pill px-3.5 py-1.5 text-xs font-semibold shadow-game transition-colors disabled:opacity-40 ' +
        (props.active === true
          ? 'bg-ss-primary text-white'
          : 'bg-white text-ss-primary hover:bg-ss-tint')
      }
    >
      {props.children}
    </button>
  )
}

// __READER8__
function StageBody(props: {
  event: PlayerEvent | null
  tw: { shown: string; done: boolean }
  onPick?: (i: number) => void
}) {
  const e = props.event
  if (e === null) {
    return <div className="grid h-full place-items-center text-sm text-white/70">准备中…</div>
  }
  if (e.kind === 'scene' && e.scene !== undefined) {
    return <SceneHeadingCard time={e.scene.time} month="" day={e.scene.date} place={e.scene.place} />
  }
  if (e.kind === 'wave') {
    return (
      <div className="grid h-full place-items-center">
        <span className="rounded-pill bg-white/20 px-4 py-1 text-xs text-white/90">分段 {e.waveNo}</span>
      </div>
    )
  }
  if (e.kind === 'choice' && e.choice !== undefined) {
    return (
      <div className="grid h-full place-items-center p-4">
        <div className="w-full max-w-md rounded-game border-2 border-ss-deep/80 bg-ss-deep/95 p-3 shadow-pop animate-rise-in">
          {e.choice.prompt !== '' && (
            <p className="mb-2 px-1 text-sm font-semibold text-ss-cyan">{e.choice.prompt}</p>
          )}
          <div className="space-y-2">
            {e.choice.options.map((o, i) => (
              <button
                key={i}
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation()
                  props.onPick?.(i)
                }}
                className="block w-full rounded-card bg-ss-deep-2 px-4 py-2.5 text-left text-sm font-medium text-white ring-1 ring-white/15 transition-colors hover:bg-ss-primary"
              >
                {o.title}
                {o.desc !== '' && <span className="mt-0.5 block text-xs text-white/70">{o.desc}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }
  if (e.kind === 'end') {
    return (
      <div className="grid h-full place-items-center">
        <div className="rounded-game bg-white px-8 py-6 text-center shadow-pop">
          <p className="text-lg font-bold text-ss-primary-ink">本篇完</p>
          <p className="mt-1 text-xs text-ss-ink-soft">可从下方「从头开始」重读</p>
        </div>
      </div>
    )
  }
// __READER9__
  // 台词：底部对话框（msg=短信样式卡片，bubble=居中气泡）
  if (e.channel === 'msg') {
    return (
      <div className="grid h-full place-items-end p-4">
        <div className="w-full space-y-2">
          <div className="ml-auto max-w-[75%] rounded-game rounded-br-sm bg-ss-primary px-3.5 py-2 text-sm leading-relaxed text-white shadow-game animate-rise-in">
            <span className="mr-2 rounded-pill bg-white/20 px-1.5 py-0.5 align-middle text-10px">短信</span>
            {props.tw.shown}
          </div>
        </div>
      </div>
    )
  }
  if (e.channel === 'bubble') {
    return (
      <div className="grid h-full place-items-center p-6">
        <div className="max-w-[80%] rounded-game bg-white px-4 py-3 text-sm leading-relaxed text-ss-ink shadow-pop animate-rise-in">
          <span className="mb-1 block text-xs font-bold text-ss-primary">{e.speaker}</span>
          {props.tw.shown}
        </div>
      </div>
    )
  }
  return (
    <div className="absolute inset-x-0 bottom-0 p-4">
      <div className="rounded-game border border-white/15 bg-ss-deep/90 p-4 shadow-pop backdrop-blur animate-rise-in">
        {e.thought ? (
          <span className="mb-1.5 inline-block rounded-pill bg-ss-gold/20 px-2 py-0.5 text-xs font-semibold text-ss-gold">
            心声
          </span>
        ) : (
          <span className="mb-1.5 inline-block rounded-r-pill bg-gradient-to-r from-ss-primary to-ss-primary-deep px-3 py-0.5 text-sm font-bold text-white">
            {e.speaker}
          </span>
        )}
        <p className="min-h-12 whitespace-pre-wrap font-story text-base leading-relaxed text-white/95">
          {props.tw.shown}
          {!props.tw.done && <span className="animate-pulse">▍</span>}
        </p>
        {props.tw.done && <p className="mt-1 text-right text-10px text-white/40">点击继续 ▸</p>}
      </div>
    </div>
  )
}
function FullTextList(props: {
  result: ReturnType<typeof extractBeats> | null
  onJumpChoice: (idx: number) => void
}) {
  const r = props.result
  if (r === null) return <p className="p-4 text-sm text-ss-ink-soft">加载中…</p>
  return (
    <div className="max-h-[32rem] space-y-2 overflow-auto bg-ss-tint/60 p-3">
      {r.meta.title !== '' && (
        <p className="rounded-card bg-white px-4 py-2 text-center text-sm font-bold text-ss-primary-ink shadow-game">
          {r.meta.episode} {r.meta.title}
        </p>
      )}
      {r.beats.map((b, i) => {
        if (b.k === 'talk') {
          return (
            <div key={i} className="rounded-card bg-white px-3.5 py-2.5 shadow-game animate-fade-in">
              {!b.thought && b.channel === 'talk' && (
                <p className="text-sm font-bold text-ss-primary">{b.speaker}</p>
              )}
              {b.thought && <p className="text-xs font-semibold text-ss-gold">心声 · {b.speaker}</p>}
              {b.channel === 'msg' && <p className="text-xs font-semibold text-ss-cyan-deep">短信 · {b.speaker}</p>}
              <p className="mt-0.5 whitespace-pre-wrap font-story text-sm leading-relaxed text-ss-ink">
                {b.sticker ? '［表情］' : b.text}
              </p>
            </div>
          )
        }
// __READER10__
        if (b.k === 'choice') {
          return (
            <div key={i} className="rounded-card border border-ss-card-border bg-white p-3 shadow-game">
              {b.prompt !== '' && <p className="mb-2 text-sm font-semibold text-ss-primary-ink">{b.prompt}</p>}
              <div className="space-y-1.5">
                {b.options.map((o, oi) => (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => props.onJumpChoice(b.idx)}
                    className="flex w-full items-center justify-between gap-2 rounded-pill bg-ss-tint px-3.5 py-2 text-sm text-ss-ink transition-colors hover:bg-ss-cyan-soft"
                  >
                    <span className="font-medium">{o.title}</span>
                    <span className="rounded-pill bg-ss-cyan-soft px-2 py-0.5 text-10px font-bold text-ss-cyan-deep">
                      从此分支播放 ▸
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )
        }
        if (b.k === 'bubble') {
          return (
            <div key={i} className="rounded-card bg-white px-3.5 py-2.5 shadow-game animate-fade-in">
              <p className="text-sm font-bold text-ss-primary">{b.speaker}</p>
              <p className="mt-0.5 whitespace-pre-wrap font-story text-sm leading-relaxed text-ss-ink">{b.text}</p>
            </div>
          )
        }
        if (b.k === 'branch_open') {
          return (
            <p key={i} className="rounded-r-pill border-l-4 border-ss-cyan bg-white px-3 py-1.5 text-xs font-bold text-ss-cyan-deep">
              分支 ▸ {b.option}
            </p>
          )
        }
        if (b.k === 'merge') {
          return (
            <p key={i} className="rounded-pill bg-ss-tint-deep px-3 py-1 text-center text-xs text-ss-ink-soft">
              合流 · 走过 {b.count} 个分支
              {b.silent.length > 0 && ' · 未选：' + b.silent.join('、')}
            </p>
          )
        }
        if (b.k === 'scene') {
          return (
            <p key={i} className="rounded-pill bg-white px-4 py-1.5 text-center text-xs text-ss-ink-soft shadow-game">
              场景 · {[b.time, b.date, b.place].filter(Boolean).join(' · ')}
            </p>
          )
        }
        return (
          <p key={i} className="text-center text-xs text-ss-ink-faint">— 分段 {b.no} —</p>
        )
      })}
    </div>
  )
}
