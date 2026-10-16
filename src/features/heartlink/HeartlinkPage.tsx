import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PhoneFrame } from '@/core/ui/primitives/phone-frame'
import { PhoneTabBar } from '@/core/ui/primitives/phone-tabbar'
import { ContactRow } from '@/core/ui/primitives/contact-row'
import { ChatBubble, ChatAvatar } from '@/core/ui/primitives/chat-bubble'
import { PhoneChoicePanel } from '@/core/ui/primitives/phone-choice'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { NeedSource } from '@/features/library/LibraryPage'
import { useSexWordsSync, useStory, useSpeakers } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useReaderStore } from '@/core/store/readerStore'
import { computeSkipSet } from '@/core/passes/fold-animations'
import type { Story } from '@/core/data/types'
import {
  createSession,
  sessionPick,
  sessionStep,
  type PlaybackSession,
} from '@/core/player/session'
import type { PlayerContext, PlayerEvent } from '@/core/player/interpreter'
import { useHeartlinkCatalog } from '@/features/heartlink/useHeartlink'
import { useAssetResolver, type AssetResolver } from '@/core/assets/useAssets'

// __HL2__
export function HeartlinkPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  useSexWordsSync()
  const { conversations } = useHeartlinkCatalog()
  const [params, setParams] = useSearchParams()
  const contactId = params.get('contact')
  const seq = params.get('seq')

  const conv = useMemo(
    () => conversations.find((c) => c.contact.id === contactId) ?? null,
    [conversations, contactId],
  )
  const chapter = useMemo(() => {
    if (conv === null) return null
    return conv.chapters.find((c) => c.order === (seq ?? '')) ?? conv.chapters[0] ?? null
  }, [conv, seq])

  const speakersQ = useSpeakers()
  // 素材解析（头像等，CDN 镜像可在设置中切换）
  const assets = useAssetResolver()
  // 主角默认名固定「魔王」（游戏中主角的称呼）
  const playerName = useReaderStore((s) => (s.playerName !== '' ? s.playerName : undefined)) ?? '魔王'
  const playerSpeakerIds = useMemo(
    () => speakersQ.data?.player?.speakerIds ?? ['avg3_100'],
    [speakersQ.data],
  )
  const playerSpeakers = useMemo(
    () => new Set(playerSpeakerIds),
    [playerSpeakerIds],
  )
  // 玩家行的说话人名跟随主角名
  const speakers = useMemo(() => {
    const base = speakersQ.data?.names ?? {}
    if (playerSpeakers.size === 0) return base
    const out = { ...base }
    for (const id of playerSpeakers) out[id] = playerName
    return out
  }, [speakersQ.data, playerSpeakers, playerName])
  const story = useStory(chapter !== null ? chapter.storyId : null).data

  if (status !== 'ready') return <NeedSource error={error} status={status} />

// __HL3__
  if (conversations.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-semibold text-white drop-shadow">Heartlink 心链</h1>
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          当前数据包中没有 entry=phone 的短信篇目（需要包含 pm 剧本与 contacts.json）。
        </GamePanel>
      </div>
    )
  }

  const beats = story !== undefined && conv !== null && chapter !== null

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-white drop-shadow">Heartlink 心链</h1>
      <div className="flex flex-wrap items-start gap-6">
        {/* 会话列表 */}
        <PhoneFrame footer={<PhoneTabBar />}>
          <div className="flex shrink-0 items-center justify-between bg-ss-tint-deep px-4 py-2.5">
            <span className="text-base font-bold text-ss-ink-strong">通讯</span>
            <span className="text-xs font-bold tracking-[0.2em] text-ss-ink-faint/70">
              クロノスフィア
            </span>
          </div>
          <div className="max-h-[30rem] divide-y divide-white/70 overflow-auto bg-ss-tint-deep px-1.5 py-1">
            {conversations.map((c) => {
              const first = c.chapters[0]
              const isActive = conv?.contact.id === c.contact.id
              return (
                <ContactRow
                  key={c.contact.id}
                  name={c.contact.name}
                  avatarUrl={assets.avgHead(c.speakerId)}
                  preview={c.contact.signature !== '' ? c.contact.signature : (first?.title ?? '')}
                  badge={c.chapters.length}
                  active={isActive}
                  showChatMark={isActive}
                  onClick={() => setParams({ contact: c.contact.id })}
                />
              )
            })}
          </div>
        </PhoneFrame>
// __HL4__
        {/* 聊天区 */}
        {conv !== null && chapter !== null && (
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {conv.chapters.map((ch) => (
                <button
                  key={ch.storyId}
                  type="button"
                  onClick={() => setParams({ contact: conv.contact.id, seq: ch.order })}
                  className={
                    'rounded-pill px-3 py-1 text-xs font-semibold transition-colors ' +
                    (ch.storyId === chapter.storyId
                      ? 'bg-white text-ss-primary shadow-game'
                      : 'bg-white/80 text-ss-ink-soft hover:bg-white')
                  }
                >
                  第{ch.order}话
                </button>
              ))}
              <span className="text-xs text-white/70">
                {conv.contact.landmark !== '' && '📍 ' + conv.contact.landmark}
              </span>
            </div>
            <PhoneFrame>
              <ChatHeader
                name={conv.contact.name}
                signature={conv.contact.signature ?? ''}
                avatarUrl={assets.avgHead(conv.speakerId)}
              />
              {beats ? (
                <ChatFlow
                  key={chapter.storyId}
                  story={story!}
                  speakers={speakers}
                  playerName={playerName}
                  playerSpeakers={playerSpeakers}
                  groupChat={conv.contact.kind === 'group'}
                  assets={assets}
                  contactAvatar={assets.avgHead(conv.speakerId)}
                  playerAvatar={assets.avgHead(playerSpeakerIds[0] ?? '')}
                />
              ) : (
                <div className="h-[26rem] p-4 text-sm text-ss-ink-soft">加载中…</div>
              )}
            </PhoneFrame>
          </div>
        )}
      </div>
    </div>
  )
}
// __HL5__
function ChatHeader(props: { name: string; signature: string; avatarUrl?: string | null }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-ss-row-line bg-white px-3 py-2">
      <ChatAvatar
        url={props.avatarUrl}
        hue="linear-gradient(135deg,#f7b7c8,#d85f84)"
        className="size-9 shrink-0"
      />
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-sm font-bold text-ss-ink-strong">
          {props.name}
          <svg viewBox="0 0 24 24" className="size-3.5 text-ss-p-ana" aria-hidden>
            <path d="M12 1.5 14.6 9.4 22.5 12l-7.9 2.6L12 22.5 9.4 14.6 1.5 12l7.9-2.6Z" fill="currentColor" />
          </svg>
        </p>
        {props.signature !== '' && (
          <p className="truncate text-xs text-ss-ink-faint">{props.signature}</p>
        )}
      </div>
    </div>
  )
}

// __HL6__
/** 单条消息的播放停留时长（毫秒，除以倍速）。 */
function eventDelay(ev: PlayerEvent | undefined): number {
  if (ev === undefined) return 300
  if (ev.kind === 'choice') return 400
  if (ev.kind === 'wave' || ev.kind === 'scene') return 420
  if (ev.kind === 'talk' && ev.sticker) return 520
  return 850
}

/**
 * 连续同一发送者的普通消息按 run 分组：只有 run 的最后一条显示头像（游戏实机如此）。
 * 判定：向后看下一条可见行，若仍是同 side + 同发送者的普通文本消息 → 非末条。
 */
function isRunEnd(history: PlayerEvent[], i: number, playerSpeakers: Set<string>): boolean {
  const cur = history[i]
  if (cur.kind !== 'talk' || cur.channel !== 'msg' || cur.sticker) return false
  const next = history[i + 1]
  if (next === undefined) return true
  if (next.kind !== 'talk' || next.channel !== 'msg' || next.sticker) return true
  const mineOf = (e: PlayerEvent): boolean =>
    e.kind === 'talk' && e.speakerId !== undefined && playerSpeakers.has(e.speakerId)
  const a = mineOf(cur)
  if (a !== mineOf(next)) return true
  // 同为玩家发送：头像固定用主角头像，视为同一 run
  if (a) return false
  return cur.speakerId !== next.speakerId
}

/**
 * 聊天流（解释器驱动）：逐条播放、选项可点选并影响后续分支、重播可重选。
 * 群聊会话（contact.kind=group）在气泡上方显示发送者名。
 */
function ChatFlow(props: {
  story: Story
  speakers: Record<string, string>
  playerName: string
  playerSpeakers: Set<string>
  groupChat: boolean
  assets: AssetResolver
  /** 联系人头像（单聊 recv 侧） */
  contactAvatar: string | null
  /** 玩家头像（send 侧） */
  playerAvatar: string | null
}) {
  const commands = props.story.commands
  const skip = useMemo(() => computeSkipSet(commands), [commands])
  const ctx: PlayerContext = useMemo(
    () => ({ speakers: props.speakers, playerName: props.playerName }),
    [props.speakers, props.playerName],
  )
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [session, setSession] = useState<PlaybackSession>(() => createSession())
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)

  const step = useCallback((): void => {
    setSession((s) => sessionStep(commands, skip, ctx, s))
  }, [commands, skip, ctx])

  // 换话由父组件以 key 重挂载实现重置；此处负责逐条推进（停在选项等待选择）
  useEffect(() => {
    if (!playing || session.pendingChoice !== null || session.finished) return
    const last = session.history[session.history.length - 1]
    const t = setTimeout(step, eventDelay(last) / speed)
    return () => clearTimeout(t)
  }, [session, playing, speed, step])

  // 播放中跟随滚动到底部
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null && playing) el.scrollTop = el.scrollHeight
  }, [session, playing])

  // 数据切换或播放完毕 → 常规滚动兜底
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null && !playing) el.scrollTop = el.scrollHeight
  }, [props.story, playing])

  const done = session.finished
  const history = session.history

  const pick = (oi: number): void => {
    setSession((s) => sessionPick(commands, skip, ctx, s, oi))
  }

  const replay = (): void => {
    // 从头重播：清空 picks，可重新选择不同回复
    setSession(createSession())
    setPlaying(true)
  }

  const skipAll = (): void => {
    // 快进到底：停在选项时自动选第一项继续（重播可重选）
    setPlaying(false)
    setSession((s0) => {
      let s = s0
      for (let guard = 0; guard < commands.length * 2; guard++) {
        if (s.finished) break
        s = s.pendingChoice !== null ? sessionPick(commands, skip, ctx, s, 0) : sessionStep(commands, skip, ctx, s)
      }
      return s
    })
  }

  return (
    <div>
      {/* 播放控制条 */}
      <div className="flex items-center gap-1.5 border-b border-ss-row-line bg-white px-3 py-1.5">
        <button
          type="button"
          onClick={() => (done ? replay() : setPlaying(!playing))}
          className="grid size-6 place-items-center rounded-pill bg-ss-primary text-white shadow-game transition-transform hover:scale-105"
          title={done ? '重新播放' : playing ? '暂停' : '播放'}
        >
          {done ? '↻' : playing ? '❚❚' : '▶'}
        </button>
        <ToggleGroup
          type="single"
          value={String(speed)}
          onValueChange={(v) => {
            if (v !== '') setSpeed(Number(v))
          }}
          className="rounded-pill border border-ss-row-line bg-ss-tint p-0.5"
        >
          {[1, 2, 4].map((s) => (
            <ToggleGroupItem key={s} value={String(s)} size="sm" className="px-1.5 py-0">
              ×{s}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {!done && (
          <button
            type="button"
            onClick={skipAll}
            className="rounded-pill bg-ss-tint px-2 py-0.5 text-10px font-bold text-ss-ink-soft"
          >
            跳过
          </button>
        )}
        {session.history.length > 0 && (
          <button
            type="button"
            onClick={replay}
            className="rounded-pill bg-ss-tint px-2 py-0.5 text-10px font-bold text-ss-ink-soft"
          >
            重播
          </button>
        )}
        <span className="ml-auto text-10px text-ss-ink-faint">
          {session.pendingChoice !== null
            ? '请选择回复…'
            : done
              ? '已读完'
              : playing
                ? '播放中…'
                : '已暂停'}
        </span>
      </div>
      <div ref={scrollRef} className="h-[26rem] space-y-2.5 overflow-auto bg-ss-tint-deep/40 p-3">
        {history.length === 0 && (
          <p className="p-4 text-sm text-ss-ink-soft">点击 ▶ 开始播放。</p>
        )}
        {history.map((b, i) => {
          if (b.kind === 'talk') {
            const mine = b.speakerId !== undefined && props.playerSpeakers.has(b.speakerId)
            if (b.sticker) {
              const stickerUrl = props.assets.phoneSticker(b.sticker)
              return (
                <div key={i} className={mine ? 'flex justify-end' : 'flex'}>
                  {stickerUrl !== null ? (
                    <img
                      src={stickerUrl}
                      alt="表情"
                      className="max-w-32 rounded-game bg-white p-1 shadow-game"
                    />
                  ) : (
                    <span className="rounded-game bg-white px-3 py-2 text-sm text-ss-ink shadow-game">
                      ［表情］
                    </span>
                  )}
                </div>
              )
            }
            if (b.channel !== 'msg') {
              // pm 篇内偶发的旁白/电话台词：居中系统样式
              return (
                <p key={i} className="text-center text-10px text-ss-ink-faint">
                  {b.speaker}：{b.text}
                </p>
              )
            }
            return (
              <ChatBubble
                key={i}
                side={mine ? 'send' : 'recv'}
                text={b.text ?? ''}
                avatarHue="linear-gradient(135deg,#b7cdf1,#5d86d6)"
                avatarUrl={
                  mine
                    ? props.playerAvatar
                    : props.groupChat && b.speakerId !== undefined
                      ? props.assets.avgHead(b.speakerId)
                      : props.contactAvatar
                }
                senderName={props.groupChat && !mine ? b.speaker : undefined}
                showAvatar={isRunEnd(history, i, props.playerSpeakers)}
                tail={false}
              />
            )
          }
          if (b.kind === 'choice') {
            const picked = session.snap.picks[b.choice?.groupId ?? '']
            if (picked === undefined) {
              // 待选择：玩家侧候选气泡（与普通气泡同尺寸），可点选
              return (
                <PhoneChoicePanel
                  key={i}
                  options={(b.choice?.options ?? []).map((o) => o.title)}
                  onPick={pick}
                />
              )
            }
            // 已选择：只显示所选回复气泡（复用气泡样式，避免圆角/尾巴改动漏改这里）
            const title = b.choice?.options[picked]?.title ?? ''
            return (
              <ChatBubble key={i} side="send" text={title} showAvatar={false} tail={false} />
            )
          }
          if (b.kind === 'scene') {
            return (
              <p key={i} className="text-center text-10px text-ss-ink-faint">
                {[b.scene?.time, b.scene?.date, b.scene?.place].filter(Boolean).join(' · ')}
              </p>
            )
          }
          if (b.kind === 'wave') {
            return (
              <p key={i} className="text-center text-10px text-ss-ink-faint">
                ··· 话题 {b.waveNo} ···
              </p>
            )
          }
          if (b.kind === 'end') {
            return (
              <p key={i} className="text-center text-10px font-semibold text-ss-ink-soft">
                — 完 —
              </p>
            )
          }
          return null
        })}
      </div>
    </div>
  )
}
