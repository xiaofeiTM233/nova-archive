import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { PageBanner } from '@/core/ui/primitives/page-banner'
import { GamePanel } from '@/core/ui/primitives/game-panel'
import { pageTitle } from '@/app/nav-items'
import { NeedSource } from '@/core/ui/primitives/need-source'
import { useActivityThemes, useCollectionTree, useContacts, useMainlineNodeInfo, useSpeakers, useStoryChapterText, useStoryIndex, useStorySetChapterText } from '@/core/queries/useLibrary'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { COLLECTION_META, isCollectionKey, type CollectionKey } from './collection-meta'
import { CollectionCards, CollectionHeading, CollectionSwitcher, PosterToggle } from './CollectionCards'
import { buildAllGroups, type CollectionGroups } from './story-groups'

/**
 * 剧情合集页（`/library`，顶栏「档案库」）：把数据包目录树按分类摊成卡片墙。
 *
 * 本页是**策展视图**——每个分类一组卡片，一张卡 = 一个有内在关联的篇目集合
 * （一位旅人的心链 / 一个 CG 故事集 / 一篇诺瓦异闻 / 一期活动 / 一章主线），
 * 适合「扫一眼有哪些故事」。
 *
 * 分组规则全在 `story-groups.ts`+`collection-meta.ts`，本文件只做分类选择 + 统计条 + 卡片排布。
 * 分类用 `?kind=` 寻址（键见 `collection-meta.ts` 的 `CollectionKey`），可直接分享某个分类的链接；
 * 缺省落到第一个有内容的分类，而不是写死某一个。
 */
export function CollectionsPage() {
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const [params, setParams] = useSearchParams()

  const { collections, isLoading } = useCollectionTree()
  const speakersQ = useSpeakers()
  const contactsQ = useContacts()
  const indexQ = useStoryIndex()
  const chapterById = useStoryChapterText()
  const novaChapterById = useStorySetChapterText()
  const mainlineInfo = useMainlineNodeInfo()
  // 活动期次对照表（期次 ↔ 活动主题 ↔ 素材）：卡面图与逐篇预览图都从这里来，不在前端写死
  const activityThemes = useActivityThemes()
  // 「隐藏海报」开关：**不记忆**，只活在页面状态里（刷新回默认出图）
  const [showPoster, setShowPoster] = useState(true)

  const kindParam = params.get('kind')
  const activeKey: CollectionKey | null =
    kindParam !== null && isCollectionKey(kindParam) ? kindParam : null

  const groups = useMemo(() => {
    if (indexQ.data === undefined || collections.length === 0) return new Map<CollectionKey, CollectionGroups>()
    const contactById: Record<string, { name: string; signature?: string }> = {}
    for (const c of contactsQ.data?.contacts ?? []) contactById[c.id] = { name: c.name, signature: c.signature }
    return buildAllGroups({
      collections,
      storyIndex: indexQ.data,
      speakerNames: speakersQ.data?.names ?? {},
      contactById,
      chapterById,
      novaChapterById,
      mainlineChapterByStoryId: mainlineInfo.chapterByStoryId,
      activityThemeByPeriod: activityThemes.themeByPeriod,
      activityImageByStoryId: activityThemes.imageByStoryId,
    })
  }, [collections, indexQ.data, speakersQ.data, contactsQ.data, chapterById, novaChapterById, mainlineInfo.chapterByStoryId, activityThemes.themeByPeriod, activityThemes.imageByStoryId])

  const available = COLLECTION_META.filter((m) => (groups.get(m.key)?.storyCount ?? 0) > 0)
  const current =
    (activeKey !== null ? groups.get(activeKey) : undefined) ?? groups.get(available[0]?.key ?? 'mainline')

  const setKind = (k: CollectionKey): void => {
    void setParams({ kind: k }, { replace: false })
  }

  if (status !== 'ready') {
    return <NeedSource error={error} status={status} title={pageTitle('/library')} />
  }

  const loading = isLoading || indexQ.isLoading

  return (
    <div className="space-y-4">
      <PageBanner title={pageTitle('/library')} />

      {loading && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">正在汇总剧情合集…</GamePanel>
      )}

      {!loading && available.length === 0 && (
        <GamePanel className="p-6 text-sm text-ss-ink-soft">数据包未包含目录树。</GamePanel>
      )}

      {!loading && available.length > 0 && (
        <>
          <CollectionSwitcher
            items={available.map((m) => {
              const g = groups.get(m.key)
              return { key: m.key, label: m.label, count: g?.groupCount ?? 0 }
            })}
            value={(current?.key ?? activeKey ?? available[0].key) as CollectionKey}
            onChange={setKind}
          />

          {current !== undefined && (
            <>
              {/* 统计条行尾挂「海报」开关（页内显示偏好，贴着这一屏的元信息） */}
              <CollectionHeading
                groups={current}
                action={<PosterToggle on={showPoster} onChange={setShowPoster} />}
              />

              <CollectionCards groups={current} hoverById={mainlineInfo.nodeById} showPoster={showPoster} />

              <SourceFooter groups={current} />
            </>
          )}
        </>
      )}
    </div>
  )
}

/**
 * 页脚溯源条：只写数据来源与卡片数，不写「软件不内置游戏剧情」这类说明文案（ui-spec §12.10、§12.14）。
 *
 * 来源仍要点名：项目硬约束是不内置任何游戏数据（docs/overview.md），
 * 合集页把篇目重新编排后更像「我们提供的内容」，所以这条链路末尾必须留下出处。
 */
function SourceFooter({ groups }: { groups: CollectionGroups }) {
  const source = useDataSourceStore((s) => s.activeSource)
  const kind = source?.kind === 'local' ? '本地目录' : '远程数据包'
  const label = source?.name !== undefined ? `「${source.name}」` : ''
  return (
    <p className="px-0.5 pt-1 text-[11px] leading-relaxed text-white/45">
      {groups.sets.length} 张卡片 · 数据源：{kind}
      {label}
    </p>
  )
}
