import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useReaderStore } from '@/core/store/readerStore'
import type { Collection, Story, StoryRef } from '@/core/data/types'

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
 * 章名文本表（`StoryChapter`）：把 `{ 'StoryChapter.1.1': '第一章', 'StoryChapter.1.2': '没有记忆的生物' }`
 * 折成 `{ 'StoryChapter.1': { title, subtitle } }`，供合集页主线卡片当档名 / 副标。
 *
 * 数据包不含该表（或无 `getTextTable`）时优雅降级为空表，卡片退回「第 N 章」。
 */
export function useStoryChapterText(): Record<string, { title?: string; subtitle?: string }> {
  return useChapterTable('StoryChapter')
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

/** 章名表通用折叠：`<Table>.<id>.<field>` → `{ '<Table>.<id>': { title, subtitle } }`（1=名称，2=副题）。 */
function useChapterTable(table: string): Record<string, { title?: string; subtitle?: string }> {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  const q = useQuery({
    queryKey: ['text-chapter', table, source?.id ?? 'none'],
    queryFn: () => source!.getTextTable!('zh-CN', table),
    enabled: ready && source?.getTextTable !== undefined,
  })

  return useMemo(() => {
    const out: Record<string, { title?: string; subtitle?: string }> = {}
    const re = new RegExp('^(' + table + '\\.\\d+)\\.(\\d+)$')
    for (const [key, value] of Object.entries(q.data ?? {})) {
      // key 形如 `StoryChapter.3.1`：最后一节是字段号（1=章名，2=副题）
      const m = re.exec(key)
      if (m === null || typeof value !== 'string') continue
      const entry = out[m[1]] ?? {}
      if (m[2] === '1') entry.title = value
      else if (m[2] === '2') entry.subtitle = value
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
