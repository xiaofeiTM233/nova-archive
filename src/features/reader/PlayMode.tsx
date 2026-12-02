/**
 * 阅读器播放模式 —— 解释器驱动的逐句播放视图（Phase 1 核心缺口）。
 * - step 播放：台词打字机、场景/话题卡、自动播放（可暂停/倍速）；
 * - 选项交互：停在选项等待选择 → choose 跳对应分支；已选路径高亮；
 * - 回放/seek：进度恢复（事件 idx + picks 确定性重放）、上一句回退、从头重播（清 picks 可重选）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MarkupText } from '@/core/ui/primitives/markup-text'
import { StickerImage } from '@/core/ui/primitives/sticker-image'
import { TypewriterText } from '@/core/ui/primitives/typewriter-text'
import type { Story } from '@/core/data/types'
import type { TextPrefs } from '@/core/parse/text-rules'
import { computeSkipSet } from '@/core/passes/fold-animations'
import {
  createSession,
  sessionPick,
  sessionSeek,
  sessionStep,
  type PlaybackSession,
} from '@/core/player/session'
import { pickKey, type PlayerContext, type PlayerEvent } from '@/core/player/interpreter'
import { progressOf, useReaderStore } from '@/core/store/reader-store'
import { useAssetResolver } from '@/core/assets/useAssets'

/** 自动播放时非台词事件的停留毫秒（除以倍速）。 */
function eventDelay(ev: PlayerEvent | undefined, autoDelay: number): number {
  if (ev === undefined) return 300
  if (ev.kind === 'talk') return autoDelay
  if (ev.kind === 'scene' || ev.kind === 'wave') return 600
  if (ev.kind === 'choice') return 400
  return 500
}

export function PlayMode(props: {
  story: Story
  speakers: Record<string, string>
  playerName: string
  /** 台词变体偏好（文本语言 × 语音语言 × 性别） */
  textPrefs: TextPrefs
  storyId: string
  /** 有值时播完给出口（主线：返回线路图 / 下一话；多集故事：返回卡片 / 下一话）；普通篇目为 undefined */
  nextLabel?: string
  /** 「下一话」按钮的悬停说明（多集故事：所在卡片 + 第几话） */
  nextTitle?: string
  onNext?: () => void
  onBack?: () => void
  backLabel?: string
  /** 从头播：忽略该篇历史进度（「下一话」直入时用，避免一进来就停在上一遍的结尾） */
  fresh?: boolean
}) {
  const { story, storyId } = props
  const commands = story.commands
  const skip = useMemo(() => computeSkipSet(commands), [commands])
  const assets = useAssetResolver()
  const ctx: PlayerContext = useMemo(
    () => ({ speakers: props.speakers, playerName: props.playerName, textPrefs: props.textPrefs }),
    [props.speakers, props.playerName, props.textPrefs],
  )

  const autoDelay = useReaderStore((s) => s.autoDelay)
  const speed = useReaderStore((s) => s.speed)

  const [session, setSession] = useState<PlaybackSession>(() => {
    // 进度恢复（播放模式存「最后事件 idx + picks」）：初始化时确定性重放到该处
    // fresh=1（从「下一话」进入）时跳过恢复，从头播这一话
    const sv = props.fresh === true ? undefined : progressOf(useReaderStore.getState().progress, props.storyId)
    if (sv !== undefined && sv.mode === 'play' && sv.idx > 0) {
      return sessionSeek(commands, skip, ctx, sv.idx, sv.picks)
    }
    return createSession()
  })
  const [auto, setAuto] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  // 打字协调：最新事件是台词 → 等打字完成（typed）再自动推进
  const latest = session.history[session.history.length - 1]
  const latestIsTalk = latest !== undefined && latest.kind === 'talk' && !session.finished
  const [typed, setTyped] = useState(false)
  // 渲染期派生：最新事件变化 → 重置打字完成标记（连续台词也会重置）
  const [seenLatest, setSeenLatest] = useState(latest)
  if (seenLatest !== latest) {
    setSeenLatest(latest)
    setTyped(false)
  }
  const onTypingDone = useCallback(() => setTyped(true), [])

  // 跟随滚动到底部
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null) el.scrollTop = el.scrollHeight
  }, [session])

  // 进度落盘（节流由渲染频度天然保证：每事件一次）
  useEffect(() => {
    const last = session.history[session.history.length - 1]
    if (last === undefined) return
    useReaderStore.getState().saveProgress(storyId, {
      idx: last.idx,
      picks: session.snap.picks,
      updatedAt: Date.now(),
      mode: 'play',
    })
  }, [session, storyId])

  const step = useCallback((): void => {
    setSession((s) => sessionStep(commands, skip, ctx, s))
  }, [commands, skip, ctx])

  const pick = useCallback(
    (optionIndex: number): void => {
      setSession((s) => sessionPick(commands, skip, ctx, s, optionIndex))
    },
    [commands, skip, ctx],
  )

  // 自动播放：非待选项/打字中/结束时按节奏推进
  useEffect(() => {
    if (!auto || session.pendingChoice !== null || session.finished) return
    if (latestIsTalk && !typed) return
    const t = window.setTimeout(step, eventDelay(latest, autoDelay) / speed)
    return () => window.clearTimeout(t)
  }, [auto, session, typed, step, autoDelay, speed, latestIsTalk, latest])

  const stepBack = (): void => {
    const prev = session.history[session.history.length - 2]
    if (prev === undefined) {
      setSession(createSession())
      return
    }
    setSession(sessionSeek(commands, skip, ctx, prev.idx, session.snap.picks))
    setAuto(false)
  }

  const replay = (): void => {
    // 从头重播：清空 picks，可重新选择不同分支
    setSession(createSession())
    setAuto(true)
  }

  const skipAll = (): void => {
    // 快进到底：停在选项时自动选第一项继续（重播可重选）
    setAuto(false)
    setSession((s0) => {
      let s = s0
      for (let guard = 0; guard < commands.length * 2; guard++) {
        if (s.finished) break
        if (s.pendingChoice !== null) s = sessionPick(commands, skip, ctx, s, 0)
        else s = sessionStep(commands, skip, ctx, s)
        if (s.pendingChoice !== null) break // 不替玩家做后续选择
      }
      return s
    })
  }

  const done = session.finished

  return (
    <>
      {/* 播放控制条：白底工具条 + 下细线，青色只留给上面的「剧情记录」标题栏；再套自己的 Card 会变成卡中卡 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-ss-row-line bg-white px-4 py-2">
        <span className="text-xs font-bold tracking-wide text-ss-ink-faint">▶ 播放</span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <PlayBtn
            onClick={() => (done ? replay() : setAuto(!auto))}
            title={done ? '重新播放' : auto ? '暂停' : '播放'}
            tone="primary"
          >
            {done ? '↻' : auto ? '❚❚' : '▶'}
          </PlayBtn>
          <PlayBtn onClick={step} title="下一句" disabled={session.pendingChoice !== null || done}>
            ▶|
          </PlayBtn>
          <PlayBtn onClick={stepBack} title="上一句" disabled={session.history.length === 0}>
            |◀
          </PlayBtn>
          <PlayBtn onClick={skipAll} title="快进到底" disabled={done}>
            ▶▶
          </PlayBtn>
          <PlayBtn onClick={replay} title="从头重播（可重选分支）" disabled={session.history.length === 0 && !done}>
            ↻
          </PlayBtn>
          <ToggleGroup
            type="single"
            value={String(speed)}
            onValueChange={(v) => {
              if (v !== '') useReaderStore.getState().setSpeed(Number(v))
            }}
            className="rounded-pill border border-ss-row-line bg-ss-tint p-0.5"
          >
            {[1, 2, 4].map((s) => (
              <ToggleGroupItem
                key={s}
                value={String(s)}
                size="sm"
                className="px-1.5 py-0 text-ss-ink-soft data-[state=on]:bg-white data-[state=on]:text-ss-primary-deep data-[state=on]:shadow-game"
              >
                ×{s}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span className="text-xs text-ss-ink-soft">
            {session.pendingChoice !== null
              ? '请做出选择…'
              : done
                ? '已播完'
                : auto
                  ? '播放中…'
                  : '已暂停'}
          </span>
        </div>
      </div>

      {/* 播放流 */}
      <div ref={scrollRef} className="max-h-[42rem] space-y-2 overflow-auto bg-ss-tint/80 p-3">
        {story.meta?.episodeId !== undefined && (
          <p className="rounded-card bg-white/60 px-4 py-1 text-center text-xs text-ss-ink-faint">
            {story.meta.episodeId}
          </p>
        )}
        {session.history.length === 0 && !done && (
          <p className="p-4 text-center text-sm text-ss-ink-soft">点击 ▶ 开始播放</p>
        )}
        {session.history.map((ev, i) => {
          const isLatest = i === session.history.length - 1
          if (ev.kind === 'talk') {
            const tags: string[] = []
            if (ev.thought) tags.push('心声')
            if (ev.channel === 'msg') tags.push('短信')
            if (ev.sticker) tags.push('表情')
            const stickerUrl = ev.sticker ? assets.phoneSticker(ev.sticker) : null
            return (
              <Card key={i} className="animate-fade-in px-4 py-3">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className={'text-sm font-bold ' + (ev.thought ? 'text-ss-ink-soft' : 'text-ss-primary')}
                  >
                    {ev.speaker}
                  </span>
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-[3px] border border-ss-row-line bg-ss-tint px-1 align-middle text-10px leading-[15px] text-ss-ink-soft"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                {stickerUrl !== null ? (
                  // 表情包本身即消息（实机不套气泡/白底）
                  <StickerImage src={stickerUrl} className="max-w-40" />
                ) : (
                  <p className="whitespace-pre-wrap font-story text-[15px] leading-loose text-ss-ink">
                    {isLatest && !done ? (
                      <TypewriterText
                        raw={ev.sticker ? '［表情］' : (ev.text ?? '')}
                        playerName={props.playerName}
                        onDone={onTypingDone}
                      />
                    ) : (
                      <MarkupText raw={ev.sticker ? '［表情］' : (ev.text ?? '')} playerName={props.playerName} />
                    )}
                  </p>
                )}
              </Card>
            )
          }
          if (ev.kind === 'scene') {
            const sc = ev.scene
            return (
              <p key={i} className="rounded-pill bg-white px-4 py-1.5 text-center text-xs text-ss-ink-soft shadow-game">
                场景 · {[sc?.time, sc?.date, sc?.place].filter(Boolean).join(' · ')}
              </p>
            )
          }
          if (ev.kind === 'wave') {
            return (
              <p key={i} className="py-1 text-center text-xs text-ss-ink-faint">
                — 分段 {ev.waveNo} —
              </p>
            )
          }
          if (ev.kind === 'choice') {
            const ch = ev.choice
            const picked =
              ch === undefined ? undefined : session.snap.picks[pickKey(ch.groupId, ch.beginIdx)]
            const resolved = picked !== undefined
            return (
              <Card key={i} className="p-3.5">
                {ch?.prompt !== '' && ch?.prompt !== undefined && (
                  <p className="mb-2 border-l-4 border-ss-primary pl-2.5 text-sm font-bold text-ss-primary-ink">
                    {ch.prompt}
                  </p>
                )}
                <div className="space-y-1.5">
                  {(ch?.options ?? []).map((o, oi) => {
                    const isPicked = resolved && picked === oi
                    const dimmed = resolved && !isPicked
                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={!isLatest || resolved}
                        onClick={() => pick(oi)}
                        className={
                          'flex w-full items-center justify-between gap-2 rounded-card border px-3.5 py-2 text-left transition-all ' +
                          (isPicked
                            ? 'border-ss-primary bg-ss-primary/10 shadow-game ring-1 ring-ss-primary/40'
                            : dimmed
                              ? 'border-ss-card-border bg-ss-tint/40 opacity-45'
                              : 'border-ss-card-border bg-ss-tint hover:border-ss-primary hover:shadow-game')
                        }
                      >
                        <span className="text-sm text-ss-ink">
                          {o.title}
                          {o.desc !== '' && <span className="ml-2 text-xs text-ss-ink-faint">{o.desc}</span>}
                        </span>
                        {isPicked && <span className="text-xs font-bold text-ss-primary">已选 ✓</span>}
                        {!resolved && (
                          <span className="text-10px text-ss-ink-faint">
                            {(ch?.options.length ?? 0) > 1 ? '选项 ' + String(oi + 1) : '选项'}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </Card>
            )
          }
          if (ev.kind === 'end') {
            return (
              <div key={i} className="space-y-2.5">
                <p className="rounded-pill bg-white px-4 py-2 text-center text-sm font-bold text-ss-primary-ink shadow-game">
                  — 完 —
                </p>
                {/* 播完给出口（主线：返回线路图 / 接下一话；多集故事：返回卡片 / 接下一话），
                    不让读者自己去找入口 */}
                {(props.onBack !== undefined || props.onNext !== undefined) && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={props.onBack}
                      className="rounded-pill bg-white px-4 py-1.5 text-xs font-semibold text-ss-primary-ink shadow-game transition-[filter] hover:brightness-105"
                    >
                      {props.backLabel ?? '返回线路图'}
                    </button>
                    {props.onNext !== undefined && props.nextLabel !== undefined && (
                      <button
                        type="button"
                        onClick={props.onNext}
                        title={props.nextTitle}
                        className="rounded-pill bg-ss-primary px-4 py-1.5 text-xs font-semibold text-white shadow-game transition-[filter] hover:brightness-110"
                      >
                        {props.nextLabel} ›
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          }
          return null
        })}
      </div>
    </>
  )
}

function PlayBtn(props: {
  onClick: () => void
  title: string
  disabled?: boolean
  // 主操作（播放/暂停）用主色，其余用浅底
  tone?: 'primary'
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled === true}
      title={props.title}
      // 按钮内容只有「▶|」「↻」这类符号，读屏需要 title 作为可读名称
      aria-label={props.title}
      className={
        'grid h-7 min-w-7 place-items-center rounded-pill px-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ' +
        (props.tone === 'primary'
          ? 'bg-ss-primary text-white hover:brightness-110'
          : 'bg-ss-tint text-ss-primary-ink hover:bg-ss-tint-deep')
      }
    >
      {props.children}
    </button>
  )
}
