// src/features/reader/ReaderPage.tsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { GamePanel } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { READER_TITLE } from '@/app/nav-items'
import { MarkupText } from '@/core/ui/primitives/markup-text'
import { StickerImage } from '@/core/ui/primitives/sticker-image'
import { NeedSource } from '@/core/ui/primitives/need-source'
import {
  useCollectionTree,
  useContacts,
  useSexWordsSync,
  useSpeakers,
  useStory,
  useStoryIndex,
} from '@/core/queries/useLibrary'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { progressOf, usePlayerName, useReaderStore, useTextPrefs } from '@/core/store/reader-store'
import { speakerNames } from '@/core/data/speakers'
import { useAssetResolver } from '@/core/assets/useAssets'
import { extractBeats } from '@/core/passes/beats'
import {
  backToGraphUrl,
  locateMainlineStory,
  nextStoryLabel,
  nextStoryUrl,
  type MainlineSource,
} from '@/features/topo/next-story'
import { buildAllGroups } from '@/features/collections/story-groups'
import {
  buildEpisodeSlots,
  episodeBackUrl,
  episodeNextLabel,
  episodeNextUrl,
  type EpisodeSlot,
} from './next-episode'
import { PlayMode } from './PlayMode'

export function ReaderPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const storyId = params.get('story')
  useSexWordsSync()
  const storyIndexData = useStoryIndex().data
  // 篇目 id 精确匹配优先；老链接 / 旧进度里的 id 可能少大小写（数据包曾把 208 篇写成小写），
  // 退一步按大小写不敏感再找一次，避免这种链接直接落到「找不到篇目」
  const ref = useMemo(() => {
    const list = storyIndexData ?? []
    const exact = list.find((r) => r.id === storyId)
    if (exact !== undefined) return exact
    const lower = (storyId ?? '').toLowerCase()
    return list.find((r) => r.id.toLowerCase() === lower) ?? null
  }, [storyIndexData, storyId])
  const storyQuery = useStory(ref)
  const story = storyQuery.data
  const speakersQ = useSpeakers()
  // 多集故事的接续靠档案库的卡片分组（目录树 + 篇目索引），先把这两份数据拉起来
  const { collections } = useCollectionTree()
  const contactsQ = useContacts()
  // 主角默认名固定「魔王」（游戏中主角的称呼）；用户可在设置里改
  const playerName = usePlayerName()
  // 玩家行的说话人名跟随主角名：立绘 id（avg3_100/101）与占位 id「1」都算玩家
  const speakers = useMemo(
    () => speakerNames(speakersQ.data, playerName),
    [speakersQ.data, playerName],
  )
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const source = useDataSourceStore((s) => s.activeSource)
  // 关卡介绍：从主线线路图节点数据取（story 表一句话简介）
  const topoQ = useQuery({
    queryKey: ['mainline-topo', source?.id ?? 'none'],
    queryFn: () => source!.getMainlineTopo!(),
    enabled: source !== null && source.getMainlineTopo !== undefined,
  })
  const stageDesc = useMemo(() => {
    for (const ch of topoQ.data?.chapters ?? []) {
      for (const n of ch.nodes) {
        if (n.storyId === storyId) return n.desc
        for (const b of n.be ?? []) if (b.storyId === storyId) return b.desc
      }
    }
    return undefined
  }, [topoQ.data, storyId])

  // ── 主线出口：这一话在主线图里能找到就给出口（从线路图进来时 from 决定「返回」去哪；
  //    从档案库/搜索直接打开的正文页也属于主线时，同样值得给「下一话」——否则读者无从接续）
  const fromParam = params.get('from')
  const from: MainlineSource | null =
    fromParam === 'mainline' || fromParam === 'graph' ? fromParam : null
  const chapterParam = params.get('chapter')
  const chapterIndex =
    chapterParam !== null && /^\d+$/.test(chapterParam) ? Number(chapterParam) : 0
  const located = useMemo(
    () => locateMainlineStory(topoQ.data, storyId),
    [topoQ.data, storyId],
  )
  const next = located?.next ?? null
  // 返回目标：带 from 用它；否则退回该话所属章的选章页
  const backSource: MainlineSource | null = from ?? (located !== null ? 'mainline' : null)
  const backChapter = from !== null ? chapterIndex : (located?.chapterIndex ?? 0)
  const progress = useReaderStore((s) => s.progress)
  // 台词变体偏好（文本语言 × 语音语言 × 性别）：换偏好要重算全文模式的 Beat 流
  const textPrefs = useTextPrefs()
  const saved = storyId !== null ? progressOf(progress, storyId) : undefined
  // 阅读模式：全文（Beat 流）或播放（解释器逐句 + 选项交互）；URL ?mode=play 可直入播放
  const [mode, setMode] = useState<'full' | 'play'>(() =>
    params.get('mode') === 'play' ? 'play' : 'full',
  )

  // ── 多集故事的接续出口：主线按**拓扑**接「下一话」（features/topo/next-story.ts），
  //    其它多集故事（诺瓦异闻 / 心链 / 旅人剧情 / 员工手册 / 活动期 …）没有拓扑图，
  //    它们的顺序就是档案库那张卡片里的篇目顺序 —— 分组规则只有一份
  //    （features/collections/story-groups.ts），这里直接消费那份产物，不重写一遍。
  const episodeSlot = useMemo<EpisodeSlot | null>(() => {
    if (storyIndexData === undefined || collections.length === 0 || storyId === null) {
      return null
    }
    const contactById: Record<string, { name: string; signature?: string }> = {}
    for (const c of contactsQ.data?.contacts ?? []) {
      contactById[c.id] = { name: c.name, signature: c.signature }
    }
    const titleById = new Map(storyIndexData.map((r) => [r.id, r.title]))
    const groups = buildAllGroups({
      collections,
      storyIndex: storyIndexData,
      speakerNames: speakersQ.data?.names ?? {},
      contactById,
      // 章名 / 诺瓦异闻章表只影响卡片标题，不影响组内顺序 —— 这里不拉，省一次读包
      chapterById: {},
    })
    const slot = buildEpisodeSlots(groups, (id) => titleById.get(id)).get(storyId) ?? null
    // 主线里能在线路图上定位到的一律按拓扑走（拓扑说没有下一话就是没有——
    // 终局 BE 也由拓扑给出，不该被卡片顺序硬接上）；卡片顺序只兜底拓扑没收录的篇目。
    if (slot !== null && slot.collectionKey === 'mainline' && located !== null) return null
    return slot
  }, [collections, storyIndexData, speakersQ.data, contactsQ.data, storyId, located])

  // ── 读完的出口（全文末尾 / 播放「— 完 —」共用）
  //    下一话：主线优先用拓扑推导的结果，没有再退回卡片里的下一篇
  const episodeNext = episodeSlot?.next ?? null
  const nextLabel =
    next !== null
      ? nextStoryLabel(next)
      : episodeNext !== null
        ? episodeNextLabel(episodeNext)
        : undefined
  const nextUrl =
    next !== null
      ? nextStoryUrl(next, backSource ?? 'mainline', mode === 'play' ? 'play' : 'full')
      : episodeNext !== null
        ? episodeNextUrl(episodeNext, mode === 'play' ? 'play' : 'full')
        : undefined
  // 返回：主线回线路图；多集故事回档案库对应分类（那张卡片墙）
  const backUrl =
    backSource !== null
      ? backToGraphUrl(backSource, backChapter)
      : episodeSlot !== null
        ? episodeBackUrl(episodeSlot)
        : null
  const backLabel =
    backSource !== null
      ? from === 'graph'
        ? '返回线路图（整图）'
        : '返回本章线路图'
      : '返回档案库'
  // 「下一话」按钮的悬停说明：多集故事给出下一话在卡片里的位置（主线拓扑不给，那是唯一真源）
  const nextTitle =
    episodeSlot !== null && episodeNext !== null
      ? `${episodeSlot.seriesTitle} · 第 ${episodeNext.index}/${episodeSlot.total} 话`
      : undefined

  const ft = useMemo(
    () => (story !== undefined ? extractBeats(story.commands, { speakers, textPrefs }) : null),
    [story, speakers, textPrefs],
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

  // 换篇目不重挂组件（同路由换 ?story=）：重置滚动恢复闸门，让新篇目重新按自己的进度定位，
  // 否则「下一话」会停在上一篇的滚动偏移上
  useEffect(() => {
    restored.current = false
    programmatic.current = false
    lastSave.current = { t: 0, y: -1 }
    const el = scrollRef.current
    if (el !== null) el.scrollTop = 0
  }, [storyId])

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

  // 滚动到 beat 并闪烁（选项跳转/分支⇄合流双向导航共用）
  const jumpToBeat = useCallback((i: number): void => {
    const el = document.getElementById('beat-' + String(i))
    if (el === null) return
    programmatic.current = true
    el.scrollIntoView({ block: 'start' })
    window.setTimeout(() => {
      programmatic.current = false
    }, 300)
    setFlash(i)
    window.setTimeout(() => setFlash(null), 2400)
  }, [])

  // 全文模式点击选项 → 滚动到该分支内容起点。
  // 必须带 beginIdx：同篇内 group id 会重复（pm 篇 7 个组都叫 "1"），只比 group+pick 会跳到第一个同 id 组。
  const jumpToChoice = useCallback(
    (beginIdx: number, pick: number): void => {
      const beats = ft?.beats
      if (beats === undefined) return
      const i = beats.findIndex((b) => b.k === 'branch_open' && b.beginIdx === beginIdx && b.pick === pick)
      if (i < 0) return
      jumpToBeat(i)
    },
    [ft, jumpToBeat],
  )

  // 点击「分支」标记 → 跳到该组合流处（同样按 beginIdx 定位，不能用 group）
  const jumpToMerge = useCallback(
    (beginIdx: number): void => {
      const beats = ft?.beats
      if (beats === undefined) return
      const i = beats.findIndex((b) => b.k === 'merge' && b.beginIdxs.includes(beginIdx))
      if (i < 0) return
      jumpToBeat(i)
    },
    [ft, jumpToBeat],
  )

  // 点击「合流」→ 跳回该组合流的选项卡（嵌套时取最近一个有选项卡的组）
  const jumpBackToChoice = useCallback(
    (beginIdxs: number[]): void => {
      const beats = ft?.beats
      if (beats === undefined) return
      for (const bi of beginIdxs) {
        const i = beats.findIndex((b) => b.k === 'choice' && b.idx === bi)
        if (i >= 0) {
          jumpToBeat(i)
          return
        }
      }
    },
    [ft, jumpToBeat],
  )

  if (status !== 'ready') return <NeedSource error={error} status={status} title={READER_TITLE} />
  // 索引未到就先等：否则深链（尤其是整页刷新）会瞬间闪出「篇目不在数据包」，
  // 也会让下面的续读判空错判成「没有可续读的篇目」
  if (storyIndexData === undefined) {
    return (
      <div className="space-y-4">
        <PageBanner title={READER_TITLE} />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">正在载入篇目索引…</GamePanel>
      </div>
    )
  }
  // 裸 /reader（首页卡片、旧书签、浏览器历史回退）不带 ?story：有进度就继续最近读过的那篇，
  // 否则回档案库 —— 不让入口停在「未选择篇目」的死页上
  if (storyId === null) {
    const ids = new Set(storyIndexData.map((r) => r.id))
    let resume: string | null = null
    let resumeAt = -1
    for (const [id, p] of Object.entries(progress)) {
      if (!ids.has(id) || p.updatedAt <= resumeAt) continue
      resume = id
      resumeAt = p.updatedAt
    }
    return <Navigate to={resume !== null ? `/reader?story=${resume}` : '/library'} replace />
  }
  if (storyQuery.error !== null) {
    return (
      <div className="space-y-4">
        <PageBanner title={READER_TITLE} />
        <GamePanel className="p-6">
          <p className="text-sm font-bold text-ss-danger">篇目加载失败</p>
          <pre className="mt-2 whitespace-pre-wrap rounded-card bg-ss-tint p-3 font-mono text-xs text-ss-ink">
            {storyQuery.error.message}
          </pre>
        </GamePanel>
      </div>
    )
  }
  if (ref === null) {
    return (
      <div className="space-y-4">
        <PageBanner title={READER_TITLE} />
        <GamePanel className="p-6 text-sm text-ss-ink-soft">
          篇目「{storyId}」不在当前数据包里，可能已随游戏版本下架。
          <Link to="/library" className="ml-1 text-ss-primary hover:underline">
            去档案库 →
          </Link>
        </GamePanel>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <PageBanner title={READER_TITLE} />

      {/* 卡片一：剧情信息（基本信息 + 官方概要） */}
      <Card className="overflow-hidden shadow-game">
        <header className="border-b border-ss-row-line bg-ss-tint px-5 py-2.5">
          <h2 className="text-sm font-bold text-ss-ink-strong">剧情信息</h2>
        </header>
        <div className="space-y-2 px-5 py-4 text-sm">
          <Kv k="篇目名" v={story?.title || ref.title} />
          <div className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-3">
            <Kv k="剧本 ID" v={story?.id ?? ref.id} mono />
            {story?.meta?.episodeId !== undefined && <Kv k="集数代号" v={story.meta.episodeId} mono />}
            <Kv k="命令规模" v={(story?.commands.length ?? ref.commandCount ?? 0) + ' 条'} mono />
          </div>
          {stageDesc !== undefined && stageDesc !== '' && (
            <div className="pt-1">
              <p className="mb-1 text-xs text-ss-ink-faint">关卡介绍</p>
              <p className="rounded-r-game border-l-4 border-ss-cyan bg-ss-tint px-4 py-3 text-sm leading-relaxed text-ss-ink">
                {stageDesc}
              </p>
            </div>
          )}
          {story !== undefined && story.summary !== '' && (
            <div className="pt-1">
              <p className="mb-1 text-xs text-ss-ink-faint">官方跳过概要</p>
              <blockquote className="rounded-r-game border-l-4 border-ss-cyan bg-ss-tint px-4 py-3 font-story text-sm leading-loose text-ss-ink">
                <MarkupText raw={story.summary} playerName={playerName} />
              </blockquote>
            </div>
          )}
        </div>
      </Card>

      {/* 卡片二：剧情记录（青色标题栏 + 模式切换 + 台词流）——外壳对齐风格页 RecordDialog 规格（无描边） */}
      <Card className="overflow-hidden rounded-game border-0 bg-white shadow-pop">
        <header className="flex items-center justify-between bg-gradient-to-r from-ss-cyan to-ss-cyan-deep px-5 py-2.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
              <path
                d="M12 2a7 7 0 0 1 7 7c0 4.9-4.6 9.6-6.4 11.2a1 1 0 0 1-1.3 0C9.6 18.6 5 13.9 5 9a7 7 0 0 1 7-7Zm0 4.6A2.4 2.4 0 1 0 12 11.4 2.4 2.4 0 0 0 12 6.6Z"
                fill="currentColor"
              />
            </svg>
            剧情记录
          </h2>
          <div className="flex items-center gap-2">
            {mode === 'full' && ft !== null && (
              <span className="text-xs text-white/85">{ft.beats.length} 句</span>
            )}
            <div className="flex overflow-hidden rounded-pill border border-white/40 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode('full')}
                className={
                  'px-3 py-0.5 transition-colors ' +
                  (mode === 'full' ? 'bg-white text-ss-cyan-deep' : 'text-white/85 hover:bg-white/15')
                }
              >
                全文
              </button>
              <button
                type="button"
                onClick={() => setMode('play')}
                className={
                  'px-3 py-0.5 transition-colors ' +
                  (mode === 'play' ? 'bg-white text-ss-cyan-deep' : 'text-white/85 hover:bg-white/15')
                }
              >
                播放
              </button>
            </div>
          </div>
        </header>
        {mode === 'play' && story !== undefined ? (
          <PlayMode
            /* key 必须有：点「下一话」是同一路由换 ?story=，不换 key 的话
               PlayMode 的 useState 初始化不会重跑，会继续用上一话的会话 */
            /* 变体偏好也进 key：换语言/性别后重挂载，让历史按新偏好重放而不是新旧混排 */
            key={
              (story?.id ?? ref.id) +
              (params.get('fresh') === '1' ? ':fresh' : '') +
              ':' +
              textPrefs.textLang +
              textPrefs.voiceLang +
              (textPrefs.male ? 'm' : 'f')
            }
            story={story}
            speakers={speakers}
            playerName={playerName}
            textPrefs={textPrefs}
            storyId={story?.id ?? ref?.id ?? ''}
            nextLabel={nextLabel}
            nextTitle={nextTitle}
            /* replace：连播多话时不让历史堆成一串，返回仍直接回到线路图 */
            onNext={
              nextUrl !== undefined
                ? () => void navigate(nextUrl, { replace: true })
                : undefined
            }
            backLabel={backUrl !== null ? backLabel : undefined}
            onBack={backUrl !== null ? () => void navigate(backUrl) : undefined}
            fresh={params.get('fresh') === '1'}
          />
        ) : (
          <>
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
                <BeatCard
                  b={b}
                  playerName={playerName}
                  jumpable={
                    b.k === 'choice' &&
                    ft.beats.some(
                      (x) => x.k === 'branch_open' && x.beginIdx === b.idx,
                    )
                  }
                  branchJumpable={
                    b.k === 'branch_open' &&
                    ft.beats.some((x) => x.k === 'merge' && x.beginIdxs.includes(b.beginIdx))
                  }
                  mergeJumpable={
                    b.k === 'merge' &&
                    b.beginIdxs.some((bi) =>
                      ft.beats.some((x) => x.k === 'choice' && x.idx === bi),
                    )
                  }
                  onJumpChoice={jumpToChoice}
                  onJumpMerge={jumpToMerge}
                  onBackToChoice={jumpBackToChoice}
                />
              </div>
            ))}
          {ft !== null && ft.beats.length === 0 && (
            <p className="p-4 text-sm text-ss-ink-soft">本篇没有可读台词。</p>
          )}
          {/* 全文模式末尾的出口：读完正文同样要能回去 / 接下一话（主线回线路图，多集故事回卡片） */}
          {ft !== null && ft.beats.length > 0 && (nextUrl !== undefined || backUrl !== null) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {backUrl !== null && (
                <button
                  type="button"
                  onClick={() => void navigate(backUrl)}
                  className="rounded-pill bg-white px-4 py-1.5 text-xs font-semibold text-ss-primary-ink shadow-game transition-[filter] hover:brightness-105"
                >
                  {backLabel}
                </button>
              )}
              {nextUrl !== undefined && nextLabel !== undefined && (
                <button
                  type="button"
                  onClick={() => void navigate(nextUrl)}
                  title={nextTitle}
                  className="rounded-pill bg-ss-primary px-4 py-1.5 text-xs font-semibold text-white shadow-game transition-[filter] hover:brightness-110"
                >
                  {nextLabel} ›
                </button>
              )}
            </div>
          )}
        </div>
          </>
        )}
      </Card>
    </div>
  )
}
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

/** 行内小标签（shadcn Badge 游戏配色变体）。 */
function LineTag(props: { text: string }) {
  return (
    <Badge variant="outline" className="rounded-[3px] px-1 align-middle text-10px leading-[15px]">
      {props.text}
    </Badge>
  )
}

const BeatCard = memo(function BeatCard(props: {
  b: ReturnType<typeof extractBeats>['beats'][number]
  playerName: string
  /** choice 且存在可跳转的分支内容 → 选项行可点击（跳到分支起点） */
  jumpable?: boolean
  /** branch_open 且存在对应合流 → 可点击（跳到合流处） */
  branchJumpable?: boolean
  /** merge 且存在对应选项卡 → 可点击（跳回选项） */
  mergeJumpable?: boolean
  onJumpChoice?: (beginIdx: number, pick: number) => void
  onJumpMerge?: (beginIdx: number) => void
  onBackToChoice?: (beginIdxs: number[]) => void
}) {
  const b = props.b
  const assets = useAssetResolver()
  if (b.k === 'talk') {
    const tags: string[] = []
    if (b.thought) tags.push('心声')
    if (b.channel === 'msg') tags.push('短信')
    if (b.sticker) tags.push('表情')
    const stickerUrl = b.sticker ? assets.phoneSticker(b.sticker) : null
    // 旁白行（说话人为空）游戏里就不画名牌，这里也整行不渲染，避免顶出一条空隙
    const showName = b.speaker !== ''
    return (
      <Card className="animate-fade-in px-4 py-3">
        {(showName || tags.length > 0) && (
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            {showName && (
              <span
                className={'text-sm font-bold ' + (b.thought ? 'text-ss-ink-soft' : 'text-ss-primary')}
              >
                {b.speaker}
              </span>
            )}
            {tags.map((t) => (
              <LineTag key={t} text={t} />
            ))}
          </div>
        )}
        {stickerUrl !== null ? (
          // 表情包本身即消息（实机不套气泡/白底）：只留图片，去掉白框与内边距。
          // 阅读器这一层已有 Card 底，所以这里不再叠一层 white。
          <StickerImage src={stickerUrl} className="max-w-40" />
        ) : (
          <p className="whitespace-pre-wrap font-story text-[15px] leading-loose text-ss-ink">
            <MarkupText raw={b.sticker ? '［表情］' : b.text} playerName={props.playerName} />
          </p>
        )}
      </Card>
    )
  }
  if (b.k === 'bubble') {
    return (
      <Card className="animate-fade-in px-4 py-3">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold text-ss-primary">{b.speaker}</span>
          <LineTag text="气泡" />
        </div>
        <p className="whitespace-pre-wrap font-story text-[15px] leading-loose text-ss-ink">
          <MarkupText raw={b.text} playerName={props.playerName} />
        </p>
      </Card>
    )
  }
  if (b.k === 'choice') {
    const jumpable = props.jumpable === true
    return (
      <Card className="p-3.5">
        {b.prompt !== '' && (
          <p className="mb-2 border-l-4 border-ss-primary pl-2.5 text-sm font-bold text-ss-primary-ink">
            {b.prompt}
          </p>
        )}
        <div className="space-y-1.5">
          {b.options.map((o, oi) => {
            const row = (
              <>
                <span className="text-sm text-ss-ink">
                  {o.title}
                  {o.desc !== '' && <span className="ml-2 text-xs text-ss-ink-faint">{o.desc}</span>}
                </span>
                <span className="flex items-center gap-1.5">
                  {jumpable && (
                    <span className="text-10px text-ss-ink-faint">跳转分支 ▸</span>
                  )}
                  <LineTag text={b.options.length > 1 ? '选项 ' + String(oi + 1) : '选项'} />
                </span>
              </>
            )
            if (!jumpable) {
              return (
                <div
                  key={oi}
                  className="flex items-center justify-between gap-2 rounded-card border border-ss-card-border bg-ss-tint px-3.5 py-2"
                >
                  {row}
                </div>
              )
            }
            return (
              <button
                key={oi}
                type="button"
                onClick={() => props.onJumpChoice?.(b.idx, oi + 1)}
                title="跳转到该分支内容"
                className="flex w-full items-center justify-between gap-2 rounded-card border border-ss-card-border bg-ss-tint px-3.5 py-2 text-left transition-colors hover:border-ss-primary hover:bg-white"
              >
                {row}
              </button>
            )
          })}
        </div>
      </Card>
    )
  }
  if (b.k === 'branch_open') {
    const jumpable = props.branchJumpable === true
    const row = (
      <>
        <span>分支 ▸ {b.option}</span>
        {jumpable && <span className="font-medium text-ss-ink-faint">到合流 ▾</span>}
      </>
    )
    if (!jumpable) {
      return (
        <p className="rounded-r-pill border-l-4 border-ss-cyan bg-white px-3 py-1.5 text-xs font-bold text-ss-cyan-deep shadow-game">
          {row}
        </p>
      )
    }
    return (
      <button
        type="button"
        onClick={() => props.onJumpMerge?.(b.beginIdx)}
        title="跳转到合流处"
        className="flex w-full items-center justify-between gap-2 rounded-r-pill border-l-4 border-ss-cyan bg-white px-3 py-1.5 text-left text-xs font-bold text-ss-cyan-deep shadow-game transition-colors hover:bg-ss-cyan-soft"
      >
        {row}
      </button>
    )
  }
  if (b.k === 'merge') {
    const jumpable = props.mergeJumpable === true
    const row = (
      <>
        <span>
          合流 · 走过 {b.count} 个分支{b.silent.length > 0 ? ' · 未选：' + b.silent.join('、') : ''}
        </span>
        {jumpable && <span className="font-bold text-ss-primary">回到选项 ▴</span>}
      </>
    )
    if (!jumpable) {
      return <p className="rounded-pill bg-ss-tint-deep px-3 py-1 text-center text-xs text-ss-ink-soft">{row}</p>
    }
    return (
      <button
        type="button"
        onClick={() => props.onBackToChoice?.(b.beginIdxs)}
        title="跳回选项卡"
        className="flex w-full items-center justify-center gap-4 rounded-pill bg-ss-tint-deep px-3 py-1 text-center text-xs text-ss-ink-soft transition-colors hover:bg-white hover:shadow-game"
      >
        {row}
      </button>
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
