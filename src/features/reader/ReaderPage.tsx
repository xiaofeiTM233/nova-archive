import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { GamePanel } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { READER_TITLE } from '@/app/nav-items'
import { MarkupText } from '@/core/ui/primitives/markup-text'
import { NeedSource } from '@/core/ui/primitives/need-source'
import { useSexWordsSync, useSpeakers, useStory, useStoryIndex } from '@/features/library/useLibrary'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useReaderStore } from '@/core/store/readerStore'
import { useAssetResolver } from '@/core/assets/useAssets'
import { extractBeats } from '@/core/passes/beats'
import {
  backToGraphUrl,
  locateMainlineStory,
  nextStoryLabel,
  nextStoryUrl,
  type MainlineSource,
} from '@/features/topo/next-story'
import { PlayMode } from './PlayMode'

export function ReaderPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const storyId = params.get('story')
  useSexWordsSync()
  const storyIndexData = useStoryIndex().data
  const ref = useMemo(
    () => (storyIndexData ?? []).find((r) => r.id === storyId) ?? null,
    [storyIndexData, storyId],
  )
  const storyQuery = useStory(ref)
  const story = storyQuery.data
  const speakersQ = useSpeakers()
  // 涓昏榛樿鍚嶅浐瀹氥€岄瓟鐜嬨€嶏紙娓告垙涓富瑙掔殑绉板懠锛夛紱鐢ㄦ埛鍙湪璁剧疆閲屾敼
  const playerName = useReaderStore((s) => (s.playerName !== '' ? s.playerName : undefined)) ?? '榄旂帇'
  // 鐜╁琛岀殑璇磋瘽浜哄悕璺熼殢涓昏鍚嶏紙鏁版嵁鍖呴噷 avg3_100 鐨勩€屽鎷夈€嶅彧鏄唴閮ㄥ崰浣嶅悕锛?  const speakers = useMemo(() => {
    const base = speakersQ.data?.names ?? {}
    const ids = speakersQ.data?.player?.speakerIds ?? []
    if (ids.length === 0) return base
    const out = { ...base }
    for (const id of ids) out[id] = playerName
    return out
  }, [speakersQ.data, playerName])
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const source = useDataSourceStore((s) => s.activeSource)
  // 鍏冲崱浠嬬粛锛氫粠涓荤嚎绾胯矾鍥捐妭鐐规暟鎹彇锛坰tory 琛ㄤ竴鍙ヨ瘽绠€浠嬶級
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

  // 鈹€鈹€ 涓荤嚎鍑哄彛锛氳繖涓€璇濆湪涓荤嚎鍥鹃噷鑳芥壘鍒板氨缁欏嚭鍙ｏ紙浠庣嚎璺浘杩涙潵鏃?from 鍐冲畾銆岃繑鍥炪€嶅幓鍝紱
  //    浠庢。妗堝簱/鎼滅储鐩存帴鎵撳紑鐨勬鏂囬〉涔熷睘浜庝富绾挎椂锛屽悓鏍峰€煎緱缁欍€屼笅涓€璇濄€嶁€斺€斿惁鍒欒鑰呮棤浠庢帴缁級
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
  // 杩斿洖鐩爣锛氬甫 from 鐢ㄥ畠锛涘惁鍒欓€€鍥炶璇濇墍灞炵珷鐨勯€夌珷椤?  const backSource: MainlineSource | null = from ?? (located !== null ? 'mainline' : null)
  const backChapter = from !== null ? chapterIndex : (located?.chapterIndex ?? 0)
  const progress = useReaderStore((s) => s.progress)
  const saved = storyId !== null ? progress[storyId] : undefined
  // 闃呰妯″紡锛氬叏鏂囷紙Beat 娴侊級鎴栨挱鏀撅紙瑙ｉ噴鍣ㄩ€愬彞 + 閫夐」浜や簰锛夛紱URL ?mode=play 鍙洿鍏ユ挱鏀?  const [mode, setMode] = useState<'full' | 'play'>(() =>
    params.get('mode') === 'play' ? 'play' : 'full',
  )

  const ft = useMemo(
    () => (story !== undefined ? extractBeats(story.commands, { speakers }) : null),
    [story, speakers],
  )
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const restored = useRef(false)
  const programmatic = useRef(false)
  const lastSave = useRef({ t: 0, y: -1 })
  const [flash, setFlash] = useState<number | null>(null)

  // 妫€绱㈣烦杞細?at=beatIdx 鈫?婊氬姩鍒拌鍙ュ苟闂儊楂樹寒锛堜紭鍏堜簬杩涘害鎭㈠锛?  const at = useMemo(() => {
    const a = params.get('at')
    return a !== null && /^\d+$/.test(a) ? Number(a) : null
  }, [params])

  // 鎹㈢瘒鐩笉閲嶆寕缁勪欢锛堝悓璺敱鎹??story=锛夛細閲嶇疆婊氬姩鎭㈠闂搁棬锛岃鏂扮瘒鐩噸鏂版寜鑷繁鐨勮繘搴﹀畾浣嶏紝
  // 鍚﹀垯銆屼笅涓€璇濄€嶄細鍋滃湪涓婁竴绡囩殑婊氬姩鍋忕Щ涓?  useEffect(() => {
    restored.current = false
    programmatic.current = false
    lastSave.current = { t: 0, y: -1 }
    const el = scrollRef.current
    if (el !== null) el.scrollTop = 0
  }, [storyId])

  // 鎭㈠涓婃闃呰浣嶇疆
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
    // 鑺傛祦锛?00ms 鍐呬笖浣嶇Щ灏忎簬 48px 涓嶈惤鐩橈紝閬垮厤婊氬姩鏃堕珮棰戝啓瀛樹笌鏁撮〉閲嶆覆鏌?    if (now - lastSave.current.t < 400 && Math.abs(y - lastSave.current.y) < 48) return
    lastSave.current = { t: now, y }
    useReaderStore.getState().saveProgress(storyId, {
      idx: y,
      picks: {},
      updatedAt: now,
    })
  }

  // 婊氬姩鍒?beat 骞堕棯鐑侊紙閫夐」璺宠浆/鍒嗘敮鈬勫悎娴佸弻鍚戝鑸叡鐢級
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

  // 鍏ㄦ枃妯″紡鐐瑰嚮閫夐」 鈫?婊氬姩鍒拌鍒嗘敮鍐呭璧风偣銆?  // 蹇呴』甯?beginIdx锛氬悓绡囧唴 group id 浼氶噸澶嶏紙pm 绡?7 涓粍閮藉彨 "1"锛夛紝鍙瘮 group+pick 浼氳烦鍒扮涓€涓悓 id 缁勩€?  const jumpToChoice = useCallback(
    (beginIdx: number, pick: number): void => {
      const beats = ft?.beats
      if (beats === undefined) return
      const i = beats.findIndex((b) => b.k === 'branch_open' && b.beginIdx === beginIdx && b.pick === pick)
      if (i < 0) return
      jumpToBeat(i)
    },
    [ft, jumpToBeat],
  )

  // 鐐瑰嚮銆屽垎鏀€嶆爣璁?鈫?璺冲埌璇ョ粍鍚堟祦澶勶紙鍚屾牱鎸?beginIdx 瀹氫綅锛屼笉鑳界敤 group锛?  const jumpToMerge = useCallback(
    (beginIdx: number): void => {
      const beats = ft?.beats
      if (beats === undefined) return
      const i = beats.findIndex((b) => b.k === 'merge' && b.beginIdxs.includes(beginIdx))
      if (i < 0) return
      jumpToBeat(i)
    },
    [ft, jumpToBeat],
  )

  // 鐐瑰嚮銆屽悎娴併€嶁啋 璺冲洖璇ョ粍鍚堟祦鐨勯€夐」鍗★紙宓屽鏃跺彇鏈€杩戜竴涓湁閫夐」鍗＄殑缁勶級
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
  if (storyQuery.error !== null) {
    return (
      <div className="space-y-4">
        <PageBanner title={READER_TITLE} />
        <GamePanel className="p-6">
          <p className="text-sm font-bold text-ss-danger">绡囩洰鍔犺浇澶辫触</p>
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
        <GamePanel className="p-6 text-sm text-ss-ink-soft">鏈€夋嫨绡囩洰锛岃浠庢。妗堝簱杩涘叆銆?/GamePanel>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <PageBanner title={READER_TITLE} />

      {/* 鍗＄墖涓€锛氬墽鎯呬俊鎭紙鍩烘湰淇℃伅 + 瀹樻柟姒傝锛?*/}
      <Card className="overflow-hidden shadow-game">
        <header className="border-b border-ss-row-line bg-ss-tint px-5 py-2.5">
          <h2 className="text-sm font-bold text-ss-ink-strong">鍓ф儏淇℃伅</h2>
        </header>
        <div className="space-y-2 px-5 py-4 text-sm">
          <Kv k="绡囩洰鍚? v={story?.title || ref.title} />
          <div className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-3">
            <Kv k="鍓ф湰 ID" v={story?.id ?? ref.id} mono />
            {story?.meta?.episodeId !== undefined && <Kv k="闆嗘暟浠ｅ彿" v={story.meta.episodeId} mono />}
            <Kv k="鍛戒护瑙勬ā" v={(story?.commands.length ?? ref.commandCount ?? 0) + ' 鏉?} mono />
          </div>
          {stageDesc !== undefined && stageDesc !== '' && (
            <div className="pt-1">
              <p className="mb-1 text-xs text-ss-ink-faint">鍏冲崱浠嬬粛</p>
              <p className="rounded-r-game border-l-4 border-ss-cyan bg-ss-tint px-4 py-3 text-sm leading-relaxed text-ss-ink">
                {stageDesc}
              </p>
            </div>
          )}
          {story !== undefined && story.summary !== '' && (
            <div className="pt-1">
              <p className="mb-1 text-xs text-ss-ink-faint">瀹樻柟璺宠繃姒傝</p>
              <blockquote className="rounded-r-game border-l-4 border-ss-cyan bg-ss-tint px-4 py-3 font-story text-sm leading-loose text-ss-ink">
                <MarkupText raw={story.summary} playerName={playerName} />
              </blockquote>
            </div>
          )}
        </div>
      </Card>

      {/* 鍗＄墖浜岋細鍓ф儏璁板綍锛堥潚鑹叉爣棰樻爮 + 妯″紡鍒囨崲 + 鍙拌瘝娴侊級鈥斺€斿澹冲榻愰鏍奸〉 RecordDialog 瑙勬牸锛堟棤鎻忚竟锛?*/}
      <Card className="overflow-hidden rounded-game border-0 bg-white shadow-pop">
        <header className="flex items-center justify-between bg-gradient-to-r from-ss-cyan to-ss-cyan-deep px-5 py-2.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
              <path
                d="M12 2a7 7 0 0 1 7 7c0 4.9-4.6 9.6-6.4 11.2a1 1 0 0 1-1.3 0C9.6 18.6 5 13.9 5 9a7 7 0 0 1 7-7Zm0 4.6A2.4 2.4 0 1 0 12 11.4 2.4 2.4 0 0 0 12 6.6Z"
                fill="currentColor"
              />
            </svg>
            鍓ф儏璁板綍
          </h2>
          <div className="flex items-center gap-2">
            {mode === 'full' && ft !== null && (
              <span className="text-xs text-white/85">{ft.beats.length} 鍙?/span>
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
                鍏ㄦ枃
              </button>
              <button
                type="button"
                onClick={() => setMode('play')}
                className={
                  'px-3 py-0.5 transition-colors ' +
                  (mode === 'play' ? 'bg-white text-ss-cyan-deep' : 'text-white/85 hover:bg-white/15')
                }
              >
                鎾斁
              </button>
            </div>
          </div>
        </header>
        {mode === 'play' && story !== undefined ? (
          <PlayMode
            /* key 蹇呴』鏈夛細鐐广€屼笅涓€璇濄€嶆槸鍚屼竴璺敱鎹??story=锛屼笉鎹?key 鐨勮瘽
               PlayMode 鐨?useState 鍒濆鍖栦笉浼氶噸璺戯紝浼氱户缁敤涓婁竴璇濈殑浼氳瘽 */
            key={(story?.id ?? ref.id) + (params.get('fresh') === '1' ? ':fresh' : '')}
            story={story}
            speakers={speakers}
            playerName={playerName}
            storyId={story?.id ?? ref?.id ?? ''}
            nextLabel={next !== null ? nextStoryLabel(next) : undefined}
            /* replace锛氳繛鎾璇濇椂涓嶈鍘嗗彶鍫嗘垚涓€涓诧紝杩斿洖浠嶇洿鎺ュ洖鍒扮嚎璺浘 */
            onNext={
              next !== null
                ? () => void navigate(nextStoryUrl(next, backSource ?? 'mainline'), { replace: true })
                : undefined
            }
            backLabel={from === 'graph' ? '杩斿洖绾胯矾鍥撅紙鏁村浘锛? : '杩斿洖鏈珷绾胯矾鍥?}
            onBack={
              backSource !== null
                ? () => void navigate(backToGraphUrl(backSource, backChapter))
                : undefined
            }
            fresh={params.get('fresh') === '1'}
          />
        ) : (
          <>
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="max-h-[42rem] space-y-2 overflow-auto bg-ss-tint/80 p-3"
        >
          {ft === null && <p className="p-4 text-sm text-ss-ink-soft">鍔犺浇涓€?/p>}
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
            <p className="p-4 text-sm text-ss-ink-soft">鏈瘒娌℃湁鍙鍙拌瘝銆?/p>
          )}
          {/* 鍏ㄦ枃妯″紡鏈熬鐨勪富绾垮嚭鍙ｏ細璇诲畬姝ｆ枃鍚屾牱瑕佽兘鍥炲埌绾胯矾鍥?/ 鎺ヤ笅涓€璇?*/}
          {ft !== null && ft.beats.length > 0 && (next !== null || backSource !== null) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {backSource !== null && (
                <button
                  type="button"
                  onClick={() => void navigate(backToGraphUrl(backSource, backChapter))}
                  className="rounded-pill bg-white px-4 py-1.5 text-xs font-semibold text-ss-primary-ink shadow-game transition-[filter] hover:brightness-105"
                >
                  {from === 'graph' ? '杩斿洖绾胯矾鍥撅紙鏁村浘锛? : '杩斿洖鏈珷绾胯矾鍥?}
                </button>
              )}
              {next !== null && (
                <button
                  type="button"
                  onClick={() =>
                    void navigate(nextStoryUrl(next, backSource ?? 'mainline', 'full'))
                  }
                  className="rounded-pill bg-ss-primary px-4 py-1.5 text-xs font-semibold text-white shadow-game transition-[filter] hover:brightness-110"
                >
                  {nextStoryLabel(next)} 鈥?                </button>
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

/** 琛屽唴灏忔爣绛撅紙shadcn Badge 娓告垙閰嶈壊鍙樹綋锛夈€?*/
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
  /** choice 涓斿瓨鍦ㄥ彲璺宠浆鐨勫垎鏀唴瀹?鈫?閫夐」琛屽彲鐐瑰嚮锛堣烦鍒板垎鏀捣鐐癸級 */
  jumpable?: boolean
  /** branch_open 涓斿瓨鍦ㄥ搴斿悎娴?鈫?鍙偣鍑伙紙璺冲埌鍚堟祦澶勶級 */
  branchJumpable?: boolean
  /** merge 涓斿瓨鍦ㄥ搴旈€夐」鍗?鈫?鍙偣鍑伙紙璺冲洖閫夐」锛?*/
  mergeJumpable?: boolean
  onJumpChoice?: (beginIdx: number, pick: number) => void
  onJumpMerge?: (beginIdx: number) => void
  onBackToChoice?: (beginIdxs: number[]) => void
}) {
  const b = props.b
  const assets = useAssetResolver()
  if (b.k === 'talk') {
    const tags: string[] = []
    if (b.thought) tags.push('蹇冨０')
    if (b.channel === 'msg') tags.push('鐭俊')
    if (b.sticker) tags.push('琛ㄦ儏')
    const stickerUrl = b.sticker ? assets.phoneSticker(b.sticker) : null
    return (
      <Card className="animate-fade-in px-4 py-3">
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
        {stickerUrl !== null ? (
          // 琛ㄦ儏鍖呮湰韬嵆娑堟伅锛堝疄鏈轰笉濂楁皵娉?鐧藉簳锛夛細鍙暀鍥剧墖锛屽幓鎺夌櫧妗嗕笌鍐呰竟璺濄€?          // 闃呰鍣ㄨ繖涓€灞傚凡鏈?Card 搴曪紝鎵€浠ヨ繖閲屼笉鍐嶅彔涓€灞?white銆?          <img src={stickerUrl} alt="琛ㄦ儏" className="max-w-40" />
        ) : (
          <p className="whitespace-pre-wrap font-story text-[15px] leading-loose text-ss-ink">
            <MarkupText raw={b.sticker ? '锛昏〃鎯咃冀' : b.text} playerName={props.playerName} />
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
          <LineTag text="姘旀场" />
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
                    <span className="text-10px text-ss-ink-faint">璺宠浆鍒嗘敮 鈻?/span>
                  )}
                  <LineTag text={b.options.length > 1 ? '閫夐」 ' + String(oi + 1) : '閫夐」'} />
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
                title="璺宠浆鍒拌鍒嗘敮鍐呭"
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
        <span>鍒嗘敮 鈻?{b.option}</span>
        {jumpable && <span className="font-medium text-ss-ink-faint">鍒板悎娴?鈻?/span>}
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
        title="璺宠浆鍒板悎娴佸"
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
          鍚堟祦 路 璧拌繃 {b.count} 涓垎鏀瘂b.silent.length > 0 ? ' 路 鏈€夛細' + b.silent.join('銆?) : ''}
        </span>
        {jumpable && <span className="font-bold text-ss-primary">鍥炲埌閫夐」 鈻?/span>}
      </>
    )
    if (!jumpable) {
      return <p className="rounded-pill bg-ss-tint-deep px-3 py-1 text-center text-xs text-ss-ink-soft">{row}</p>
    }
    return (
      <button
        type="button"
        onClick={() => props.onBackToChoice?.(b.beginIdxs)}
        title="璺冲洖閫夐」鍗?
        className="flex w-full items-center justify-center gap-4 rounded-pill bg-ss-tint-deep px-3 py-1 text-center text-xs text-ss-ink-soft transition-colors hover:bg-white hover:shadow-game"
      >
        {row}
      </button>
    )
  }
  if (b.k === 'scene') {
    return (
      <p className="rounded-pill bg-white px-4 py-1.5 text-center text-xs text-ss-ink-soft shadow-game">
        鍦烘櫙 路 {[b.time, b.date, b.place].filter(Boolean).join(' 路 ')}
      </p>
    )
  }
  return <p className="py-1 text-center text-xs text-ss-ink-faint">鈥?鍒嗘 {b.no} 鈥?/p>
})
