// 跨页面共享的数据查询 hooks：把数据源的读取能力绑定到 React Query，供 features 各页直接消费。
// 放在 core 而非 features，是因为这些 hooks 被 collections / heartlink / reader / search / settings / mapping 共同使用。
import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useDataSourceStore } from '@/core/store/data-source-store'
import { useReaderStore } from '@/core/store/reader-store'
import type { ActivityTheme, Collection, MainlineChapter, MainlineChapterRef, MainlineNode, Story, StoryRef } from '@/core/data/types'

function useSourceReady(): boolean {
  return useDataSourceStore((s) => s.status === 'ready' && s.activeSource !== null)
}

export function useCollections() {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  return useQuery({
    queryKey: ['collections', source?.id ?? 'none'],
    queryFn: () => source!.getCollections(),
    enabled: ready,
  })
}

export function useStoryIndex() {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  return useQuery({
    queryKey: ['story-index', source?.id ?? 'none'],
    queryFn: () => source!.getStoryIndex(),
    enabled: ready,
  })
}

export function useStory(ref: StoryRef | string | null) {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  const id = typeof ref === 'string' ? ref : (ref?.id ?? null)
  return useQuery<Story>({
    queryKey: ['story', source?.id ?? 'none', id ?? 'none'],
    queryFn: () => source!.getStory(ref!),
    enabled: ready && ref !== null,
  })
}

export function useCollectionTree(): {
  collections: Collection[]
  isLoading: boolean
  error: string | null
} {
  const q = useCollections()
  return {
    collections: q.data ?? [],
    isLoading: q.isLoading,
    error: q.error instanceof Error ? q.error.message : null,
  }
}

export function useSpeakers() {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  return useQuery({
    queryKey: ['speakers', source?.id ?? 'none'],
    queryFn: () => source!.getSpeakers!(),
    enabled: ready && source?.getSpeakers !== undefined,
  })
}

export function useContacts() {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  return useQuery({
    queryKey: ['contacts', source?.id ?? 'none'],
    queryFn: () => source!.getContacts!(),
    enabled: ready && source?.getContacts !== undefined,
  })
}

/**
 * 章名文本表（`StoryChapter`）：把 `{ 'StoryChapter.1.1': '第一章', 'StoryChapter.1.2': '没有记忆的生物' }` 折成 `{ 'StoryChapter.1': { title, subtitle, era } }`，供合集页主线卡片当档名 / 副标 / 纪年。
 * 数据包不含该表（或无 `getTextTable`）时优雅降级为空表，卡片退回「第 N 章」。
 */
export function useStoryChapterText(): Record<string, { title?: string; subtitle?: string; era?: string }> {
  return useChapterTable('StoryChapter')
}

/** 主线节点身上的旁证信息（tooltip 用）：同线路图那一份 `catalog/mainline-topo.json`。 */
export interface MainlineNodeInfo {
  /** 编号（`01` / `终局` / `幕间 上`）；线路图里才有，篇目表里没有 */
  code?: string
  /** 关卡介绍（story 表 .2） */
  desc?: string
  /** 关卡预览横幅名（该章 `banner_avg_chapterX`） */
  banner?: string
  time?: string
}

/**
 * 主线篇目 id → 节点旁证（编号 / 简介 / 横幅 / 时间）+ 篇目 id → 所属章节旁证。
 * 章节旁证按**篇目 id**索引（键统一小写）：线路图的 `chapter` 把插在中间的特别篇也算一章，和目录组号不是一套编号，章与组只能靠两边都有的篇目 id 认；不塞进 `story-groups.ts`（那里是纯函数分组，依赖线路图 JSON 会把「分组」和「素材元数据」两条线缠死）。
 */
export function useMainlineNodeInfo(): {
  nodeById: Readonly<Record<string, MainlineNodeInfo>>
  // 主线篇目 id（小写）→ 所属章节旁证（章名 / 副题 / 章节竖版图 / 预览横幅）
  chapterByStoryId: Readonly<Record<string, MainlineChapterRef>>
} {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  const q = useQuery({
    queryKey: ['mainline-topo', source?.id ?? 'none'],
    queryFn: () => source!.getMainlineTopo!(),
    enabled: ready && source?.getMainlineTopo !== undefined,
  })

  return useMemo(() => {
    const nodeById: Record<string, MainlineNodeInfo> = {}
    const chapterByStoryId: Record<string, MainlineChapterRef> = {}
    for (const ch of q.data?.chapters ?? []) {
      const { banner, storyIds } = walkChapter(ch, nodeById)
      const ref: MainlineChapterRef = {
        chapter: ch.chapter,
        label: ch.label,
        name: ch.name,
        ...(ch.era !== '' ? { era: ch.era } : {}),
        ...(ch.image !== undefined ? { image: ch.image } : {}),
        ...(banner !== null ? { banner } : {}),
      }
      for (const id of storyIds) chapterByStoryId[id.toLowerCase()] = ref
    }
    return { nodeById, chapterByStoryId }
  }, [q.data])
}

/**
 * 活动期次对照表（`catalog/activity-themes.json`）：期次 → 活动主题 → 素材。
 *
 * 前端**不写死**期次与素材的对应关系：期次号与游戏内活动主题 id 没有推导关系
 * （第 1 期是 11100、第 2 期 20101、第 3 期又回到 10104），对照表由数据管线从
 * 游戏的 `ActivityStory` / `ActivityStoryChapter` 两张表读出后随包分发。
 *
 * 返回两份索引：
 * - `themeByPeriod`：期次号 → 该期主题（含卡面横幅素材名）；
 * - `imageByStoryId`：篇目 id（小写）→ 该篇的逐篇插图素材名（没有逐篇图的篇目不在表里）。
 */
export function useActivityThemes(): {
  themeByPeriod: Readonly<Record<number, ActivityTheme>>
  imageByStoryId: Readonly<Record<string, string>>
} {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  const q = useQuery({
    queryKey: ['activity-themes', source?.id ?? 'none'],
    queryFn: () => source!.getActivityThemes!(),
    enabled: ready && source?.getActivityThemes !== undefined,
  })

  return useMemo(() => {
    const themeByPeriod: Record<number, ActivityTheme> = {}
    const imageByStoryId: Record<string, string> = {}
    for (const t of q.data?.themes ?? []) {
      themeByPeriod[t.period] = t
      for (const [id, asset] of Object.entries(t.stories ?? {})) imageByStoryId[id.toLowerCase()] = asset
    }
    return { themeByPeriod, imageByStoryId }
  }, [q.data])
}

/** 递归摊平一章的节点（含 `be` 里嵌的分支小卡），返回该章的横幅名与篇目 id 列表。 */
function walkChapter(
  ch: MainlineChapter,
  out: Record<string, MainlineNodeInfo>,
): { banner: string | null; storyIds: string[] } {
  let chapterBanner: string | null = null
  const storyIds: string[] = []
  const walk = (n: MainlineNode): void => {
    if (n.storyId !== undefined) {
      if (out[n.storyId] === undefined) {
        const info: MainlineNodeInfo = { code: n.code, desc: n.desc, banner: n.banner, time: n.time }
        out[n.storyId] = info
      }
      storyIds.push(n.storyId)
    }
    if (chapterBanner === null && n.banner !== undefined) chapterBanner = n.banner
    for (const b of n.be ?? []) walk(b)
  }
  for (const n of ch.nodes) walk(n)
  return { banner: chapterBanner, storyIds }
}

/**
 * 诺瓦异闻章表（`StorySetChapter`）：`{ 'StorySetChapter.1001.1': '#01', 'StorySetChapter.1001.2': '刀尖之寒，掌心之暖' }`
 * 折成 `{ 'StorySetChapter.1001': { title: '#01', subtitle: '刀尖之寒，掌心之暖' } }`。
 *
 * 与主线是两张独立的表（异闻是「故事集」体系，不是章节体系），所以单独取、单独折。
 */
export function useStorySetChapterText(): Record<string, { title?: string; subtitle?: string }> {
  return useChapterTable('StorySetChapter')
}

/** 章名表通用折叠：`<Table>.<id>.<field>` → `{ '<Table>.<id>': { title, subtitle, era } }`（1=名称，2=副题，3=纪年）。 */
function useChapterTable(table: string): Record<string, { title?: string; subtitle?: string; era?: string }> {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  const q = useQuery({
    queryKey: ['text-chapter', table, source?.id ?? 'none'],
    queryFn: () => source!.getTextTable!('zh-CN', table),
    enabled: ready && source?.getTextTable !== undefined,
  })

  return useMemo(() => {
    const out: Record<string, { title?: string; subtitle?: string; era?: string }> = {}
    const re = new RegExp('^(' + table + '\\.\\d+)\\.(\\d+)$')
    for (const [key, value] of Object.entries(q.data ?? {})) {
      // key 形如 `StoryChapter.3.1`：最后一节是字段号（1=章名，2=副题，3=纪年「星塔历 996 年」）
      const m = re.exec(key)
      if (m === null || typeof value !== 'string') continue
      const entry = out[m[1]] ?? {}
      if (m[2] === '1') entry.title = value
      else if (m[2] === '2') entry.subtitle = value
      else if (m[2] === '3') entry.era = value
      out[m[1]] = entry
    }
    return out
  }, [q.data, table])
}

/** ==SEXn== 性别代词表：拉取后注入 readerStore（渲染组件从 store 取，避免层层传参）。 */
export function useSexWordsSync(): void {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  const available = ready && source?.getSexWords !== undefined
  const q = useQuery({
    queryKey: ['sex-words', source?.id ?? 'none'],
    queryFn: () => source!.getSexWords!(),
    enabled: available,
  })
  useEffect(() => {
    if (q.data !== undefined) {
      useReaderStore.getState().setSexWords(q.data.words ?? {})
    }
  }, [q.data])
}
