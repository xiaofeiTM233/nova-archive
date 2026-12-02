// src/features/heartlink/HeartlinkPage.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'

import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { pageTitle } from '@/app/nav-items'
import { PhoneFrame } from '@/core/ui/primitives/phone-frame'
import { ContactRow } from '@/core/ui/primitives/contact-row'
import { ChatBubble } from '@/core/ui/primitives/chat-bubble'
import { ChatAvatar } from '@/core/ui/primitives/chat-avatar'
import { PhoneChoicePanel } from '@/core/ui/primitives/phone-choice'
import { TypingBubble } from '@/core/ui/primitives/typing-bubble'
import { PinIcon } from '@/core/ui/primitives/pin-icon'
import { StickerImage } from '@/core/ui/primitives/sticker-image'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { NeedSource } from '@/core/ui/primitives/need-source'
import { useSexWordsSync, useStory, useSpeakers } from '@/core/queries/useLibrary'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { usePlayerName, useTextPrefs } from '@/core/store/reader-store'
import { computeSkipSet } from '@/core/passes/fold-animations'
import type { Story, StoryCommand } from '@/core/data/types'
import {
  createSession,
  sessionPick,
  sessionStep,
  type PlaybackSession,
} from '@/core/player/session'
import { advance, pickKey, type PlayerContext, type PlayerEvent } from '@/core/player/interpreter'
import type { TextPrefs } from '@/core/parse/text-rules'
import { useHeartlinkCatalog, type HeartlinkChapter } from '@/features/heartlink/useHeartlink'
import { useAssetResolver, type AssetResolver } from '@/core/assets/useAssets'
import { speakerNames } from '@/core/data/speakers'
import { cn } from '@/lib/cn'
import { useDragScroll } from '@/features/topo/useDragScroll'
import {
  IconPause,
  IconPlay,
  IconReplay,
  IconSkip,
  IconStep,
} from '@/core/assets/play-icons'

export function HeartlinkPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  useSexWordsSync()
  const { conversations } = useHeartlinkCatalog()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  // 话题菜单（聊天头部按钮展开）
  const [menuOpen, setMenuOpen] = useState(false)
  const contactId = params.get('contact')
  const seq = params.get('seq')
  const topicParam = params.get('topic')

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
  const playerName = usePlayerName()
  // 台词变体偏好：短信同样有中日/男女四套文本
  const textPrefs = useTextPrefs()
  // 玩家行判定：主角立绘 id + 剧本里的玩家占位 id（"1"）都算玩家
  const playerSpeakers = useMemo(() => {
    const p = speakersQ.data?.player
    return new Set([...(p?.speakerIds ?? ['avg3_100']), ...(p?.talkIds ?? [])])
  }, [speakersQ.data])
  // 玩家行的说话人名跟随主角名
  const speakers = useMemo(
    () => speakerNames(speakersQ.data, playerName),
    [speakersQ.data, playerName],
  )
  const story = useStory(chapter !== null ? chapter.storyId : null).data

  // 当前话按 SetGroupId 切成的话题段，以及选中的那一个（一次只放一个话题）
  const topics = useMemo(
    () =>
      story !== undefined && chapter !== null
        ? splitTopics(story.commands, chapter.storyId, chapter.order, playerName, textPrefs)
        : [],
    [story, chapter, playerName, textPrefs],
  )
  const topic = useMemo(
    () => topics.find((t) => t.no === (topicParam ?? '')) ?? topics[0] ?? null,
    [topics, topicParam],
  )
  /** 只含当前话题命令的剧本（解释器不会跨话题播下去） */
  const topicStory = useMemo(
    () =>
      story !== undefined && topic !== null
        ? { ...story, commands: story.commands.slice(topic.start, topic.end) }
        : null,
    [story, topic],
  )

  /**
   * 下一个话题（跨话）：当前话末个话题之后，接下一话的首个话题。
   * 用 `useContactTopics` 拿到该联系人的**全部**话题（已按话序排列），
   * 定位当前话题在其中的位置后取下一个；已是最后一个则返回 null（不显示按钮）。
   */
  const allTopics = useContactTopics(conv?.chapters ?? [], playerName, textPrefs)
  const nextTopic = useMemo(() => {
    if (topic === null || chapter === null) return null
    const cur = allTopics.findIndex((t) => t.seq === chapter.order && t.no === topic.no)
    if (cur < 0) return null
    return allTopics[cur + 1] ?? null
  }, [allTopics, topic, chapter])

  if (status !== 'ready') return <NeedSource error={error} status={status} title={pageTitle('/heartlink')} />

  if (conversations.length === 0) {
    return (
      <div className="space-y-4">
        <PageBanner title={pageTitle('/heartlink')} />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          当前数据包中没有短信篇目。
        </GamePanel>
      </div>
    )
  }

  const beats = topicStory !== null && conv !== null && topic !== null

  return (
    <div className="space-y-4">
      <PageBanner
        title={pageTitle('/heartlink')}
        actions={
          /* 手机界面旁的电源键（实机样式）：点击关闭手机、返回首页 */
          <button
            type="button"
            onClick={() => navigate('/')}
            title="返回首页"
            aria-label="返回首页"
            className="grid size-8 place-items-center rounded-pill border-2 border-white/70 text-white/90 transition-colors hover:border-white hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" className="size-4.5">
              <path d="M12 3.5v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path
                d="M7.2 6.6a7 7 0 1 0 9.6 0"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        }
      />
      {/* `items-stretch`：左侧列表机身**拉伸到与右侧聊天机身同高**，
          不再靠「滚动区 +54px」这种硬编码去凑（聊天头改一行字号/行高就会失准，
          事实上改成两行签名后就已经差出 14px）。
          拉伸能生效的前提是左侧机身**固有高度为 0**——内容全部装在一个
          `absolute inset-0` 的内层里，否则列表条目会把整行撑高（实测 2919px）。 */}
      <div className="flex flex-wrap items-stretch gap-6">
        {/* 会话列表：`shrink-0` 必须留在外层包装上——PhoneFrame 自带 `max-w-full`，
            若内部被压成非 flex 项，宽度会被撑满整行（曾经踩过：列表占满 1120px）。
            地标已并入聊天头的签名行，两侧无需再为地标行让位。 */}
        {/* 外层 `flex` 是为了让 PhoneFrame 以 `align-items: stretch` 吃掉列高——
            若外层是普通块盒，机身高 = 内容高 = 0（内容已改为绝对定位）。 */}
        <div className="flex shrink-0">
          <PhoneFrame
            className={cn(
              'relative flex flex-col',
              // 未选会话时右侧不渲染、没有可对齐的对象，给个固定高度兜底
              conv !== null && chapter !== null ? '' : 'h-[calc(min(35rem,100vh-21.75rem)+112px)]',
            )}
          >
            {/* 内层绝对定位：高度由拉伸后的机身决定（definite），
                于是 `flex-1` 才有可分配的空间，滚动区才能精确吃到剩余高度。 */}
            <div className="absolute inset-0 flex flex-col">
              <div className="flex shrink-0 items-center bg-ss-tint-deep px-4 py-2.5">
                <span className="text-base font-bold text-ss-ink-strong">通讯</span>
              </div>
              <div className="h-0 min-h-0 flex-1 divide-y divide-white/70 overflow-auto bg-ss-tint-deep px-1.5 py-1">
                {conversations.map((c) => {
                  const first = c.chapters[0]
                  const isActive = conv?.contact.id === c.contact.id
                  return (
                    <ContactRow
                      key={c.contact.id}
                      name={c.contact.name}
                      avatarUrl={assets.avgHead(c.speakerId)}
                      avatarFallbackUrl={assets.avgHeadFallback(c.speakerId)}
                      preview={c.contact.signature !== '' ? c.contact.signature : (first?.title ?? '')}
                      badge={c.chapters.length}
                      active={isActive}
                      onClick={() => setParams({ contact: c.contact.id })}
                    />
                  )
                })}
              </div>
            </div>
          </PhoneFrame>
        </div>
        {/* 聊天区 */}
        {conv !== null && chapter !== null && (
          <div className="min-w-0 flex-1">
            <PhoneFrame width="chat">
              <ChatHeader
                name={conv.contact.name}
                signature={conv.contact.signature ?? ''}
                landmark={conv.contact.landmark ?? ''}
                avatarUrl={assets.avgHead(conv.speakerId)}
                avatarFallbackUrl={assets.avgHeadFallback(conv.speakerId)}
                topicNo={topic?.no ?? ''}
                menuOpen={menuOpen}
                onToggleMenu={() => setMenuOpen((o) => !o)}
              />
              {menuOpen && topic !== null && (
                <TopicMenu
                  chapters={conv.chapters}
                  current={chapter.order + ':' + topic.no}
                  playerName={playerName}
                  textPrefs={textPrefs}
                  onPick={(t) => {
                    setMenuOpen(false)
                    setParams({ contact: conv.contact.id, seq: t.seq, topic: t.no })
                  }}
                />
              )}
              {beats ? (
                <ChatFlow
                  key={chapter.storyId + ':' + topic.no}
                  story={topicStory!}
                  speakers={speakers}
                  playerName={playerName}
                  textPrefs={textPrefs}
                  playerSpeakers={playerSpeakers}
                  groupChat={conv.contact.kind === 'group'}
                  assets={assets}
                  contactAvatar={assets.avgHead(conv.speakerId)}
                  contactAvatarFallback={assets.avgHeadFallback(conv.speakerId)}
                  playerAvatar={assets.playerHead()}
                  nextTopicLabel={nextTopic !== null ? topicButtonLabel(nextTopic) : null}
                  onNextTopic={
                    nextTopic !== null
                      ? () =>
                          setParams({
                            contact: conv.contact.id,
                            seq: nextTopic.seq,
                            topic: nextTopic.no,
                          })
                      : undefined
                  }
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
function ChatHeader(props: {
  name: string
  signature: string
  /** 角色位置（如「幸运绿洲号车顶」）：接在个性签名后面，同一行 */
  landmark: string
  avatarUrl?: string | null
  /** `avatarUrl` 加载失败时的备选（S 档缺图回退 XL 档） */
  avatarFallbackUrl?: string | null
  /** 当前话题号（按钮上显示「话题 N」） */
  topicNo: string
  menuOpen: boolean
  onToggleMenu: () => void
}) {
  // 签名与位置合成一行：`签名 · 📍位置`。
  // 位置原先单独占一行放在机身上方（地标 + Pin 图标），
  // 现按用户要求并入签名行，省掉一整行高度，也避免位置信息离角色名太远。
  // 但**定位针图标必须留着**——只剩一行小字时「已读不回是犯罪」和「幸运绿洲号车顶」
  // 会连成一串，看不出后半截是地点而不是更多的签名文字（用户已反馈）。
  // 数据实测：28 个联系人里 24 个两者都有、4 个只有签名、0 个只有位置，但代码仍兼容位置独存。
  const hasSignature = props.signature !== ''
  const hasLandmark = props.landmark !== ''

  return (
    <div className="flex items-center gap-2.5 border-b border-ss-row-line bg-white px-3 py-2">
      {/* 头像尺寸与列表行、聊天气泡统一（size-bubble-avatar = 50px） */}
      <ChatAvatar
        url={props.avatarUrl}
        fallbackUrl={props.avatarFallbackUrl}
        hue="linear-gradient(135deg,#f7b7c8,#d85f84)"
        className="size-bubble-avatar shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-ss-ink-strong">{props.name}</p>
        {(hasSignature || hasLandmark) && (
          <p className="flex min-w-0 items-center gap-1 text-xs text-ss-ink-faint">
            {hasSignature && <span className="min-w-0 truncate">{props.signature}</span>}
            {hasSignature && hasLandmark && <span className="shrink-0">·</span>}
            {hasLandmark && (
              <>
                {/* 定位针紧贴位置文字之前，与 PageBanner / RecordDialog 共用同一个原语 */}
                <PinIcon className="size-3" />
                <span className="min-w-0 truncate">{props.landmark}</span>
              </>
            )}
          </p>
        )}
      </div>
      {/* 「列表」描边胶囊：展开该联系人的话题菜单（游戏内即用它切话题） */}
      <button
        type="button"
        onClick={props.onToggleMenu}
        aria-expanded={props.menuOpen}
        title="切换话题"
        className={
          'flex shrink-0 items-center gap-1 rounded-pill border px-2.5 py-1 text-xs font-semibold transition-colors ' +
          (props.menuOpen
            ? 'border-ss-primary bg-ss-primary text-white'
            : 'border-ss-ink-faint/50 text-ss-ink-soft hover:border-ss-primary hover:text-ss-primary')
        }
      >
        <svg viewBox="0 0 24 24" fill="none" className="size-3.5">
          <path
            d="M4 6.5h16M4 12h16M4 17.5h10"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        话题 {props.topicNo}
      </button>
    </div>
  )
}

/** 一个可切换的话题：所属话 + 话题号 + 命令区间 + 首句。 */
interface HeartlinkTopic {
  seq: string
  /** 篇目 id（如 pm10301），用于在菜单里标注来源 */
  pmId: string
  no: string
  start: number
  end: number
  firstLine: string
}

/**
 * 话题菜单：列出该联系人全部话里的话题，每项 =「话题 N + pm 来源 + 该话题第一句」。
 * 一个选项就是一个话题；选中后聊天区只放这一个话题的内容。
 */
function TopicMenu(props: {
  chapters: HeartlinkChapter[]
  current: string
  playerName: string
  textPrefs: TextPrefs
  onPick: (t: HeartlinkTopic) => void
}) {
  const topics = useContactTopics(props.chapters, props.playerName, props.textPrefs)
  return (
    <div className="max-h-52 shrink-0 divide-y divide-ss-row-line overflow-auto border-b border-ss-row-line bg-white/95">
      {topics.map((t) => {
        const key = t.seq + ':' + t.no
        const active = key === props.current
        return (
          <button
            key={key}
            type="button"
            onClick={() => props.onPick(t)}
            className={
              'flex w-full items-baseline gap-2 px-3 py-2 text-left transition-colors hover:bg-ss-tint ' +
              (active ? 'bg-ss-tint' : '')
            }
          >
            <span
              className={
                'shrink-0 text-xs font-bold ' + (active ? 'text-ss-primary' : 'text-ss-ink-strong')
              }
            >
              话题 {t.no}
            </span>
            <span className="shrink-0 text-10px text-ss-ink-faint">{t.pmId}</span>
            <span className="min-w-0 flex-1 truncate text-xs text-ss-ink-faint">{t.firstLine}</span>
          </button>
        )
      })}
    </div>
  )
}

/** 按 SetGroupId 把一篇目的命令流切成话题段；无分组时整篇算一个话题。 */
function splitTopics(
  commands: StoryCommand[],
  pmId: string,
  seq: string,
  playerName: string,
  textPrefs: TextPrefs,
): HeartlinkTopic[] {
  const starts: number[] = []
  // 选项块内部的 SetGroupId 不作切点：否则会把一个选项块拦腰切断，
  // 解释器找不到 ChoiceEnd 会丢分支内容（pm11701 / pm14101 实测存在这种写法）
  const openGroups: string[] = []
  commands.forEach((c, i) => {
    if (c.cmd === 'SetPhoneMsgChoiceBegin') {
      openGroups.push(String(c.param[0] ?? ''))
    } else if (c.cmd === 'SetPhoneMsgChoiceEnd') {
      const g = String(c.param[0] ?? '')
      const k = openGroups.indexOf(g)
      if (k >= 0) openGroups.splice(k, 1)
    } else if (c.cmd === 'SetGroupId' && openGroups.length === 0) {
      starts.push(i)
    }
  })
  const bounds = starts.length > 0 ? starts : [0]
  return bounds.map((start, k) => {
    const end = k + 1 < bounds.length ? bounds[k + 1] : commands.length
    const no = starts.length > 0 ? String(commands[start].param[0] ?? '') : '01'
    return {
      seq,
      pmId,
      no,
      start,
      end,
      firstLine: firstLineOfCommands(commands.slice(start, end), playerName, textPrefs),
    }
  })
}

/** 该联系人全部话里的话题（含首句），供话题菜单显示。 */
function useContactTopics(
  chapters: HeartlinkChapter[],
  playerName: string,
  textPrefs: TextPrefs,
): HeartlinkTopic[] {
  const source = useDataSourceStore((s) => s.activeSource)
  const results = useQueries({
    queries: chapters.map((ch) => ({
      queryKey: ['story', source?.id ?? 'none', ch.storyId],
      queryFn: () => source!.getStory(ch.storyId),
      enabled: source !== null,
    })),
  })
  const out: HeartlinkTopic[] = []
  chapters.forEach((ch, i) => {
    const s = results[i]?.data
    if (s !== undefined) out.push(...splitTopics(s.commands, ch.storyId, ch.order, playerName, textPrefs))
  })
  return out
}

/** 一段命令里的第一条短信文本：跳过话题分隔/旁白/贴纸（空串表示取不到）。 */
function firstLineOfCommands(
  commands: StoryCommand[],
  playerName: string,
  textPrefs: TextPrefs,
): string {
  const ctx: PlayerContext = { speakers: {}, playerName, textPrefs }
  const skip = computeSkipSet(commands)
  let s = createSession()
  for (let guard = 0; guard < 40 && !s.finished && s.pendingChoice === null; guard++) {
    s = sessionStep(commands, skip, ctx, s)
    const ev = s.history[s.history.length - 1]
    if (ev === undefined) break
    if (ev.kind === 'talk' && ev.channel === 'msg' && (ev.text ?? '') !== '') return ev.text ?? ''
  }
  return ''
}

/** 单条消息的播放停留时长（毫秒，除以倍速）。 */
function eventDelay(ev: PlayerEvent | undefined): number {
  if (ev === undefined) return 300
  if (ev.kind === 'choice') return 400
  if (ev.kind === 'wave' || ev.kind === 'scene') return 420
  if (ev.kind === 'talk' && ev.sticker) return 520
  return 850
}

/**
 * 「下一个话题」按钮的文案。
 * 跨话时标出话号，让玩家知道跳到了哪一话（例：「下一话 · 话题 02」）。
 */
function topicButtonLabel(t: HeartlinkTopic): string {
  return '下一个话题 ' + t.no
}

/**
 * 是否为一段连续消息的**第一条**（决定是否渲染头像）。
 *
 * 实机行为（SnowShot_2026-10-09_21-40-35）：同一发送者连续多条消息时，
 * **只有第一条带头像**，后续消息左侧留空（“我是鸢尾”有头像，
 * 紧跟的“啊，谢谢夸奖……”“这是以前拍的一张照片”都没有）。
 *
 * 早期实现用的是 run 的**末条**带头像，与实机相反。
 */
/**
 * 一条历史事件在"头像分段"里的身份。
 * - `peer`：对方的消息（文本 / 贴纸）
 * - `mine`：玩家自己的消息（文本 / 贴纸 / 已选定的选项）
 * - null：不是消息（话题标记 wave、场景 scene、尚未选择的 choice 面板）
 *
 * choice 算 `mine`（选项是玩家说的一句话，分段时要算作「换人」），
 * 但**它自己不画气泡**——选项文案只是面板按钮的标签，玩家真正发出去的那句
 * 是分支里的 SetPhoneMsg，会以 talk 事件出现。若两边都画就会连着冒出两条
 * 一模一样的蓝气泡（用户 m02952 报的症状）。
 */
function msgSide(
  e: PlayerEvent,
  playerSpeakers: Set<string>,
): 'peer' | 'mine' | null {
  if (e.kind === 'talk') {
    if (e.channel !== 'msg') return null
    return e.speakerId !== undefined && playerSpeakers.has(e.speakerId) ? 'mine' : 'peer'
  }
  if (e.kind === 'choice' && e.choice !== undefined) return 'mine'
  return null
}

/**
 * 当前这条消息是否是**该段连续消息的最后一条**（决定是否渲染头像）。
 *
 * 规则（用户口径）：任意一方的连续消息中，**有且只有一个头像**，
 * 放在该段连续消息的**最后一个非「正在输入」消息**旁边。
 *
 * 判定方式：向后找下一条"消息"——
 * - 找不到，或中间隔着 wave（话题边界）→ 本段结束 → 出头像
 * - 下一条消息是**同一方** → 不是段末，不重复头像
 * - 下一条消息是**另一方** → 本段结束 → 出头像
 *
 * 「正在输入」气泡不参与判定：它渲染在最后一条消息之后，
 * 因此最后一条消息仍然带头像（两者并排出现）。
 */
function isRunEnd(history: PlayerEvent[], i: number, playerSpeakers: Set<string>): boolean {
  const cur = msgSide(history[i], playerSpeakers)
  if (cur === null) return false
  for (let j = i + 1; j < history.length; j++) {
    const e = history[j]
    if (e.kind === 'wave') return true // 话题边界：本段到此为止
    const side = msgSide(e, playerSpeakers)
    if (side === null) continue // 场景/未选选项等：跳过
    return side !== cur // 下一条换人 → 本段结束
  }
  return true
}

/**
 * 聊天流（解释器驱动）：逐条播放、选项可点选并影响后续分支、重播可重选。
 * 群聊会话（contact.kind=group）在气泡上方显示发送者名。
 */
function ChatFlow(props: {
  story: Story
  speakers: Record<string, string>
  playerName: string
  textPrefs: TextPrefs
  playerSpeakers: Set<string>
  groupChat: boolean
  assets: AssetResolver
  /** 联系人头像（单聊 recv 侧） */
  contactAvatar: string | null
  /** 联系人头像的兜底档（S 缺图时回退 XL） */
  contactAvatarFallback: string | null
  /** 玩家头像（send 侧） */
  playerAvatar: string | null
  /** 下一个话题的按钮文案；null 表示已是最后一个话题（不渲染按钮） */
  nextTopicLabel?: string | null
  /** 点击跳到下一个话题 */
  onNextTopic?: () => void
}) {
  const commands = props.story.commands
  const skip = useMemo(() => computeSkipSet(commands), [commands])
  const ctx: PlayerContext = useMemo(
    () => ({ speakers: props.speakers, playerName: props.playerName, textPrefs: props.textPrefs }),
    [props.speakers, props.playerName, props.textPrefs],
  )
  const scrollRef = useRef<HTMLDivElement | null>(null)
  // 聊天区支持按住拖动平移（与线路图同一套手感）：双向，纵向可翻记录、横向可拖宽气泡
  const drag = useDragScroll(scrollRef, 'both')
  const [session, setSession] = useState<PlaybackSession>(() => createSession())
  // 默认暂停：点击聊天区逐条翻；也可用 ▶ 自动播放（游戏内点屏幕翻台词同此）
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)

  const done = session.finished
  const history = session.history

  // 命令流已按话题切片传入，播到段末即结束；不会跨到下一个话题
  const canAdvance = !session.finished && session.pendingChoice === null

  // 下一个停点事件（advance 为纯函数，可安全预览）
  const nextEvent = useMemo(
    () =>
      session.pendingChoice !== null || session.finished
        ? null
        : advance(commands, skip, ctx, session.snap).events[0],
    [commands, skip, ctx, session],
  )

  // 「正在输入…」：**任意一方**要发下一条文本消息时，都先摆一个三点气泡。
  // - 下一条是对方文本 → 左侧、白底（实机 SnowShot_21-40-35 的「...」）
  // - 下一条是玩家文本 → 右侧、蓝底
  //
  // 何时不显示：
  // - 刚打开话题（history 为空）：只显示「··· 话题 N ···」标记，不摆占位气泡
  // - 正在自动播放（避免闪烁）
  // - 停在选项上（玩家要选，不是打字）/ 已结束
  //   注意：选项**选定后**那一条回复会作为 talk? 不，它是 choice 事件，
  //   由 nextEvent 判断不到，所以选择面板期间不显示是刻意的。
  const nextTalkSide: 'recv' | 'send' | null =
    nextEvent?.kind === 'talk'
      ? nextEvent.speakerId !== undefined && props.playerSpeakers.has(nextEvent.speakerId)
        ? 'send'
        : 'recv'
      : null
  const showTyping =
    !playing &&
    history.length > 0 &&
    session.pendingChoice === null &&
    !session.finished &&
    nextTalkSide !== null

  // 「正在输入」**永远不带头像**：
  // 头像只贴在该段连续消息的最后一条上（见 isRunEnd），而「...」排在它后面，
  // 属于同一个人"继续要说话"的状态，再给一个头像就变成一段里两个头像了。
  // （渲染处用等宽占位 span 撑出与有头像时一致的左/右缩进。）

  const step = useCallback((): void => {
    setSession((s) => sessionStep(commands, skip, ctx, s))
  }, [commands, skip, ctx])

  /** 步进：手动推进一句（与点聊天区同义，但按钮化后可精确点一次） */
  const stepOnce = useCallback((): void => {
    if (!canAdvance) return
    setPlaying(false)
    setSession((s) => sessionStep(commands, skip, ctx, s))
  }, [canAdvance, commands, skip, ctx])

  // 换话题由父组件以 key 重挂载实现重置；此处负责逐条推进（停在选项）
  useEffect(() => {
    if (!playing || !canAdvance) return
    const last = history[history.length - 1]
    const t = setTimeout(step, eventDelay(last) / speed)
    return () => clearTimeout(t)
  }, [playing, canAdvance, history, speed, step])

  // 跟随滚动到底部。
  // 按 `session` 触发而不是只按 `playing`：跳过后内容一次性变长、
  // 若只依赖 `playing`，`setPlaying(false)` 与内容更新分属两个渲染，
  // effect 会跑在内容变长之前 → scrollTop 停在 0（实测 bug）。
  useEffect(() => {
    const el = scrollRef.current
    if (el === null) return
    el.scrollTop = el.scrollHeight
  }, [session])

  /**
   * 选定一个选项。
   *
   * ⚠️ 必须吞掉紧随的 click：点击选项后选项面板被卸载，React 合成事件的
   * 冒泡链在卸载瞬间断裂——面板容器上的 stopPropagation **不会执行**，
   * click 会直接冒泡到聊天容器触发 advanceByClick，造成「点选项同时多步进一次」。
   * 这里记录时间戳，由容器的 onClickCapture 检查并拦截。
   */
  const pickAtRef = useRef(0)
  const pick = (oi: number): void => {
    pickAtRef.current = Date.now()
    setSession((s) => sessionPick(commands, skip, ctx, s, oi))
  }

  /** 点击聊天区翻下一条（话题边界处不越界，需显式点「继续下一个话题」） */
  const advanceByClick = (): void => {
    // 刚点过选项 → 这次 click 是选项点击冒泡上来的残响，不步进
    if (Date.now() - pickAtRef.current < 300) return
    if (!canAdvance) return
    step()
  }

  const replay = (): void => {
    // 从头重播：清空 picks，可重新选择不同回复；回到默认暂停态
    setSession(createSession())
    setPlaying(false)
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
      {/* 播放控制条：左 播放/暂停·步进·倍速，右 重播·跳过
          图标用 lucide 矢量图标（不走素材 API），按钮统一 28px */}
      <div className="flex items-center gap-1.5 border-b border-ss-row-line bg-white px-3 py-1.5">
        {/* —— 左对齐 —— */}
        <button
          type="button"
          onClick={() => (done ? replay() : setPlaying(!playing))}
          className="grid size-7 shrink-0 place-items-center rounded-pill bg-ss-primary text-white shadow-game transition-transform hover:scale-105"
          title={done ? '重新播放' : playing ? '暂停' : '播放'}
          aria-label={done ? '重新播放' : playing ? '暂停' : '播放'}
        >
          {playing && !done ? (
            <IconPause className="size-4" strokeWidth={2.4} fill="currentColor" />
          ) : (
            <IconPlay className="size-4" strokeWidth={2.4} fill="currentColor" />
          )}
        </button>

        <button
          type="button"
          onClick={stepOnce}
          disabled={!canAdvance}
          className="grid size-7 shrink-0 place-items-center rounded-pill bg-ss-primary text-white shadow-game transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
          title="下一句"
          aria-label="下一句"
        >
          <IconStep className="size-4" strokeWidth={2.4} />
        </button>

        {/* 倍速：纯文字 ×1 / ×2 / ×4，选中态为主色圆底 */}
        <ToggleGroup
          type="single"
          value={String(speed)}
          onValueChange={(v) => {
            if (v !== '') setSpeed(Number(v))
          }}
          className="flex items-center gap-0.5 rounded-pill bg-ss-tint p-0.5"
        >
          {[1, 2, 4].map((s) => (
            <ToggleGroupItem
              key={s}
              value={String(s)}
              size="sm"
              className="grid !size-7 !shrink-0 !place-items-center !rounded-pill !p-0 text-[11px] font-bold data-[state=on]:text-white"
              title={`${s} 倍速`}
              aria-label={`${s} 倍速`}
            >
              ×{s}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {/* —— 右对齐 —— */}
        <div className="ml-auto flex items-center gap-1.5">
          {(session.history.length > 0 || done) && (
            <button
              type="button"
              onClick={replay}
              className="grid size-7 shrink-0 place-items-center rounded-pill bg-ss-primary text-white shadow-game transition-transform hover:scale-105"
              title="重播"
              aria-label="重播"
            >
              <IconReplay className="size-4" strokeWidth={2.4} />
            </button>
          )}
          {!done && (
            <button
              type="button"
              onClick={skipAll}
              className="grid size-7 shrink-0 place-items-center rounded-pill bg-ss-primary text-white shadow-game transition-transform hover:scale-105"
              title="跳过"
              aria-label="跳过"
            >
              <IconSkip className="size-4" strokeWidth={2.6} />
            </button>
          )}
        </div>
      </div>
      {/* 点击聊天区翻下一条；按住拖动可平移（纵向翻记录 / 横向拖动，与线路图同手感） */}
      <div
        ref={scrollRef}
        onClick={advanceByClick}
        onClickCapture={drag.onClickCapture}
        onPointerDown={drag.onPointerDown}
        // 键盘等价于「点一下聊天区」：仅当还有下一条时才是可操作区域
        role={canAdvance ? 'button' : undefined}
        tabIndex={canAdvance ? 0 : undefined}
        aria-label={canAdvance ? '下一条消息' : undefined}
        onKeyDown={
          canAdvance
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  advanceByClick()
                }
              }
            : undefined
        }
        className={cn(
          'h-[min(35rem,calc(100vh-21.75rem))] space-y-2.5 overflow-auto bg-ss-tint-deep/40 p-3',
          drag.dragging ? 'cursor-grabbing select-none' : canAdvance ? 'cursor-pointer' : '',
        )}
      >
        {/* 未开始对话：什么都不摆（话题标记会在播下一条时出现），
            不放"点击这里开始"之类的提示文案——用户要求保持干净。 */}
        {history.map((b, i) => {
          if (b.kind === 'talk') {
            const mine = b.speakerId !== undefined && props.playerSpeakers.has(b.speakerId)
            if (b.sticker) {
              const stickerUrl = props.assets.phoneSticker(b.sticker)
              // 贴纸也是一条消息，遵循同一套 run 头像规则（实机贴纸也带头像）
              const showStickerAvatar = isRunEnd(history, i, props.playerSpeakers)
              const stickerAvatarUrl = mine
                ? props.playerAvatar
                : props.groupChat && b.speakerId !== undefined
                  ? props.assets.avgHead(b.speakerId)
                  : props.contactAvatar
              return (
                <div
                  key={i}
                  className={cn('flex items-end gap-2', mine ? 'justify-end' : 'justify-start')}
                >
                  {!mine &&
                    (showStickerAvatar ? (
                      <ChatAvatar
                        url={stickerAvatarUrl}
                        fallbackUrl={
                          mine
                            ? undefined
                            : props.groupChat && b.speakerId !== undefined
                              ? props.assets.avgHeadFallback(b.speakerId)
                              : props.contactAvatarFallback
                        }
                        hue="linear-gradient(135deg,#b7cdf1,#5d86d6)"
                        className="size-bubble-avatar shrink-0"
                      />
                    ) : (
                      <span className="size-bubble-avatar shrink-0" aria-hidden />
                    ))}
                  {stickerUrl !== null ? (
                    // 表情包是**独立一条消息**，不套气泡：没有白底、内边距、圆角和阴影，
                    // 光图本身就是那条消息（实机即如此）。加白框会看成一张"贴图卡片"。
                    <StickerImage
                      src={stickerUrl}
                      className="max-w-32 drop-shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                    />
                  ) : (
                    <span className="rounded-bubble bg-white px-3 py-2 text-sm text-ss-ink shadow-bubble">
                      ［表情］
                    </span>
                  )}
                  {mine &&
                    (showStickerAvatar ? (
                      <ChatAvatar
                        url={stickerAvatarUrl}
                        hue="linear-gradient(135deg,#9db9e8,#4a72c9)"
                        className="size-bubble-avatar shrink-0"
                        initial={props.playerName.slice(0, 1)}
                      />
                    ) : (
                      <span className="size-bubble-avatar shrink-0" aria-hidden />
                    ))}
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
                avatarFallbackUrl={
                  mine
                    ? undefined
                    : props.groupChat && b.speakerId !== undefined
                      ? props.assets.avgHeadFallback(b.speakerId)
                      : props.contactAvatarFallback
                }
                senderName={props.groupChat && !mine ? b.speaker : undefined}
                showAvatar={isRunEnd(history, i, props.playerSpeakers)}
                // 主角无立绘（素材源不含玩家自建角色）→ 用名字首字占位
                avatarInitial={mine ? props.playerName.slice(0, 1) : undefined}
                // 实机气泡无尾巴（尾巴是旧版脑补的，实机是纯圆角矩形）
                tail={false}
              />
            )
          }
          if (b.kind === 'choice') {
            const picked =
              b.choice === undefined ? undefined : session.snap.picks[pickKey(b.choice.groupId, b.choice.beginIdx)]
            if (picked !== undefined) {
              // 已选：**默认不画气泡**。选项文案只是面板上的按钮标签，真正「发出去的那条消息」
              // 是所选分支里的第一条命令。实测 596 篇剧本的 743 个手机选项分支，741 个有内容
              // 且第一条都是玩家自己的 SetPhoneMsg：615 条与选项文案逐字相同，其余是同义的另一句
              // （选项「惊恐」→ 实际发 emoji_surprise_a）。两边都画就会连着冒出两条一样的
              // 蓝气泡（用户 m02952 报的症状）。
              //
              // 兜底：仍有 2 个空分支（`stev_03_01.json:285`、`stev_03_06.json:25`，
              // Begin→JumpTo→End 紧接对方的复述），此时若不画标签，玩家点完选项毫无反应。
              for (let j = i + 1; j < history.length; j++) {
                const n = history[j]
                if (n.kind === 'talk') return null
                if (n.kind === 'choice' || n.kind === 'wave' || n.kind === 'end') break
              }
              return (
                <ChatBubble
                  key={i}
                  side="send"
                  text={b.choice?.options[picked]?.title ?? ''}
                  avatarUrl={props.playerAvatar}
                  avatarInitial={props.playerName.slice(0, 1)}
                  // 走到这里说明后面没有可播的消息，这条标签就是本段最后一条 → 带头像
                  showAvatar
                  tail={false}
                />
              )
            }
            // 待选择：与实机一致 —— 深蓝选项面板与上方气泡**左对齐**（不是贴到机身左缘，
            // 要让开左侧头像列），右侧另挂一枚玩家头像（与面板底边对齐，不在面板框内）
            return (
              // 阻止冒泡：点选项不能同时触发聊天区的「翻下一条」
              // 这层只是布局与事件拦截，不是可操作控件，故不加 role/tabIndex
              <div
                key={i}
                className="flex items-end gap-2"
                // 让开左侧头像列（头像 50px + 间距 8px）：实机里选项容器起于 x≈654，
                // 而对方头像占 x≈600–650，面板是从头像**右侧**开始的。
                style={{ paddingLeft: 'calc(var(--spacing-bubble-avatar) + 0.5rem)' }}
                onClick={(e) => {
                  e.stopPropagation()
                }}
              >
                {/* 轮到玩家选回复：不显示「正在输入」（那是对方的状态，不是玩家的） */}
                <PhoneChoicePanel
                  options={(b.choice?.options ?? []).map((o) => o.title)}
                  onPick={pick}
                  className="min-w-0 flex-1"
                />
                <ChatAvatar
                  url={props.playerAvatar}
                  hue="linear-gradient(135deg,#9db9e8,#4a72c9)"
                  initial={props.playerName.slice(0, 1)}
                  className="size-bubble-avatar shrink-0"
                />
              </div>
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
              <div key={i} className="space-y-2.5">
                <p className="text-center text-10px font-semibold text-ss-ink-soft">— 完 —</p>
                {/* 本话题读完：给一个直达下一个话题的入口（跨话也能接上） */}
                {props.onNextTopic !== undefined && props.nextTopicLabel != null && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        // 不要触发聊天区的「翻下一条」
                        e.stopPropagation()
                        props.onNextTopic?.()
                      }}
                      className="rounded-pill bg-ss-primary px-4 py-1.5 text-xs font-semibold text-white shadow-game transition-[filter] hover:brightness-110"
                    >
                      {props.nextTopicLabel} ›
                    </button>
                  </div>
                )}
              </div>
            )
          }
          return null
        })}
        {/* 「正在输入」：任意一方要发下一条消息时都显示三点气泡
            （对方=左侧白底，玩家=右侧蓝底）；不带头像（头像归该段最后一条消息） */}
        {showTyping && nextTalkSide !== null && (
          <div
            className={cn(
              'flex items-end gap-2',
              nextTalkSide === 'send' ? 'justify-end' : 'justify-start',
            )}
          >
            {nextTalkSide === 'recv' && (
              <span className="size-bubble-avatar shrink-0" aria-hidden />
            )}
            <TypingBubble side={nextTalkSide} />
            {nextTalkSide === 'send' && (
              <span className="size-bubble-avatar shrink-0" aria-hidden />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
