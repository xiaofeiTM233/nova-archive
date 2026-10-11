import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PhoneFrame } from '@/core/ui/primitives/phone-frame'
import { ContactRow } from '@/core/ui/primitives/contact-row'
import { ChatBubble } from '@/core/ui/primitives/chat-bubble'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { NeedSource } from '@/features/library/LibraryPage'
import { useStory, useSpeakers } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useReaderStore } from '@/core/store/readerStore'
import { extractBeats } from '@/core/passes/beats'
import { useHeartlinkCatalog } from '@/features/heartlink/useHeartlink'

// __HL2__
export function HeartlinkPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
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
  // 主角默认名固定「魔王」（游戏中主角的称呼）
  const playerName = useReaderStore((s) => (s.playerName !== '' ? s.playerName : undefined)) ?? '魔王'
  const playerSpeakers = useMemo(
    () => new Set(speakersQ.data?.player?.speakerIds ?? ['avg3_100']),
    [speakersQ.data],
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

  const beats =
    story !== undefined && conv !== null && chapter !== null
      ? extractBeats(story.commands, { speakers })
      : null

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-white drop-shadow">Heartlink 心链</h1>
      <div className="flex flex-wrap items-start gap-6">
        {/* 会话列表 */}
        <PhoneFrame>
          <div className="bg-gradient-to-b from-ss-primary-deep to-ss-primary px-4 py-2.5">
            <span className="text-base font-bold text-white">通讯</span>
          </div>
          <div className="max-h-[30rem] space-y-0.5 overflow-auto p-2">
            {conversations.map((c) => {
              const first = c.chapters[0]
              return (
                <ContactRow
                  key={c.contact.id}
                  name={c.contact.name}
                  preview={c.contact.signature !== '' ? c.contact.signature : (first?.title ?? '')}
                  badge={c.chapters.length}
                  active={conv?.contact.id === c.contact.id}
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
              <ChatHeader name={conv.contact.name} signature={conv.contact.signature ?? ''} />
              <ChatFlow
                key={chapter.storyId}
                beats={beats === null ? null : beats.beats}
                playerName={playerName}
                playerSpeakers={playerSpeakers}
                contactHue="linear-gradient(135deg,#b7cdf1,#5d86d6)"
              />
            </PhoneFrame>
          </div>
        )}
      </div>
    </div>
  )
}
// __HL5__
function ChatHeader(props: { name: string; signature: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-ss-row-line bg-white px-3 py-2">
      <span
        className="size-9 rounded-pill border-2 border-white shadow-game"
        style={{ background: 'linear-gradient(135deg,#f7b7c8,#d85f84)' }}
        aria-hidden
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
function beatDelay(b: ReturnType<typeof extractBeats>['beats'][number]): number {
  if (b.k === 'choice') return 700
  if (b.k === 'wave' || b.k === 'merge' || b.k === 'branch_open') return 420
  if (b.k === 'talk' && b.sticker) return 520
  return 850
}

function ChatFlow(props: {
  beats: ReturnType<typeof extractBeats>['beats'] | null
  playerName: string
  playerSpeakers: Set<string>
  contactHue: string
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [visibleCount, setVisibleCount] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)

  // 换话由父组件以 key 重挂载实现重置；此处仅负责逐条推进
  useEffect(() => {
    if (props.beats === null || !playing) return
    if (visibleCount >= props.beats.length) return
    const delay = beatDelay(props.beats[visibleCount]) / speed
    const t = setTimeout(() => setVisibleCount((c) => c + 1), delay)
    return () => clearTimeout(t)
  }, [props.beats, visibleCount, playing, speed])

  // 播放中跟随滚动到底部
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null && playing) el.scrollTop = el.scrollHeight
  }, [visibleCount, playing])

  // 数据切换或播放完毕 → 常规滚动兜底
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null && !playing) el.scrollTop = el.scrollHeight
  }, [props.beats, playing])

  const beats = props.beats
  const shown = beats === null ? null : beats.slice(0, visibleCount)
  const done = beats !== null && visibleCount >= beats.length

  return (
    <div>
      {/* 播放控制条 */}
      {beats !== null && (
        <div className="flex items-center gap-1.5 border-b border-ss-row-line bg-white px-3 py-1.5">
          <button
            type="button"
            onClick={() => (done ? (setVisibleCount(0), setPlaying(true)) : setPlaying(!playing))}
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
              onClick={() => {
                setPlaying(false)
                setVisibleCount(beats.length)
              }}
              className="rounded-pill bg-ss-tint px-2 py-0.5 text-10px font-bold text-ss-ink-soft"
            >
              跳过
            </button>
          )}
          <span className="ml-auto text-10px text-ss-ink-faint">
            {done ? '已读完' : playing ? '播放中…' : '已暂停'}
          </span>
        </div>
      )}
      <div ref={scrollRef} className="h-[26rem] space-y-2.5 overflow-auto bg-ss-tint-deep/40 p-3">
        {beats === null && <p className="p-4 text-sm text-ss-ink-soft">加载中…</p>}
        {shown !== null &&
          shown.map((b, i) => {
          if (b.k === 'talk' && b.channel === 'msg') {
            const mine = b.speakerId !== undefined && props.playerSpeakers.has(b.speakerId)
            if (b.sticker) {
              return (
                <div key={i} className={mine ? 'flex justify-end' : 'flex'}>
                  <span className="rounded-game bg-white px-3 py-2 text-sm text-ss-ink shadow-game">
                    ［表情］
                  </span>
                </div>
              )
            }
            return (
              <ChatBubble
                key={i}
                side={mine ? 'send' : 'recv'}
                text={b.text}
                avatarHue={props.contactHue}
              />
            )
          }
// __HL7__
          if (b.k === 'choice') {
            // 手机选项 = 玩家侧的候选气泡，与普通气泡同尺寸（游戏内即如此）
            return (
              <div key={i} className="space-y-2.5">
                {b.options.map((o, oi) => (
                  <div key={oi} className="flex justify-end">
                    <div className="relative max-w-[70%] rounded-game rounded-br-sm bg-white px-3.5 py-2 text-sm leading-relaxed text-ss-ink shadow-game ring-1 ring-ss-primary/40">
                      <span
                        className="absolute bottom-0 -right-1 size-3 rotate-45 rounded-[2px] bg-white"
                        aria-hidden
                      />
                      {o.title}
                    </div>
                  </div>
                ))}
              </div>
            )
          }
          if (b.k === 'branch_open') {
            return (
              <p key={i} className="text-center text-10px font-semibold text-ss-ink-faint">
                ▸ {b.option}
              </p>
            )
          }
          if (b.k === 'merge') {
            return (
              <p key={i} className="text-center text-10px text-ss-ink-faint">
                — 合流 —
              </p>
            )
          }
          if (b.k === 'wave') {
            return (
              <p key={i} className="text-center text-10px text-ss-ink-faint">
                ··· 话题 {b.no} ···
              </p>
            )
          }
          return null
        })}
      {beats !== null && beats.length === 0 && (
        <p className="p-4 text-sm text-ss-ink-soft">本话没有消息。</p>
      )}
    </div>
    </div>
  )
}
