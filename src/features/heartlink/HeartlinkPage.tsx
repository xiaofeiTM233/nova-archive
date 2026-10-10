import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

import { GamePanel } from '@/core/ui/primitives/panel'
import { PhoneFrame } from '@/core/ui/primitives/phone-frame'
import { ContactRow } from '@/core/ui/primitives/contact-row'
import { ChatBubble } from '@/core/ui/primitives/chat-bubble'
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
  const speakers = useMemo(() => speakersQ.data?.names ?? {}, [speakersQ.data])
  const playerName =
    useReaderStore((s) => (s.playerName !== '' ? s.playerName : undefined)) ??
    speakersQ.data?.player?.defaultName ??
    '主角'
  const playerSpeakers = useMemo(
    () => new Set(speakersQ.data?.player?.speakerIds ?? ['avg3_100']),
    [speakersQ.data],
  )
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
function ChatFlow(props: {
  beats: ReturnType<typeof extractBeats>['beats'] | null
  playerName: string
  playerSpeakers: Set<string>
  contactHue: string
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null) el.scrollTop = el.scrollHeight
  }, [props.beats])

  return (
    <div ref={scrollRef} className="h-[26rem] space-y-2.5 overflow-auto bg-ss-tint-deep/40 p-3">
      {props.beats === null && <p className="p-4 text-sm text-ss-ink-soft">加载中…</p>}
      {props.beats !== null &&
        props.beats.map((b, i) => {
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
      {props.beats !== null && props.beats.length === 0 && (
        <p className="p-4 text-sm text-ss-ink-soft">本话没有消息。</p>
      )}
    </div>
  )
}
