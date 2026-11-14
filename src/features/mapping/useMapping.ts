// 映射页的数据钩子：AvgCharacter 原表 + 章节表。
// AvgCharacter 优先读数据包自带的 `avg-character.json`（全字段，含复用关系与名牌色），老数据包没有这一份时退回 `speakers.json`（只有 id → 显示名）并在页面标出降级。
// 章节取目录树（collections）+ 三张文本表（`StoryChapter` / `StorySetChapter` / `Chapter`），文本表缺失时按表逐张降级（取不到就空表，章行仍然出得来）。
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useCollections } from '@/features/library/useLibrary'
import {
  buildAvgCharacterRows,
  buildChapterRows,
  foldChapterTable,
  type AvgCharacterRow,
  type ChapterRow,
} from './mapping-data'

export interface AvgCharacterData {
  rows: AvgCharacterRow[]
  // true = 原始 AvgCharacter 表；false = 回退到说话人名字表（无复用/名牌色）
  raw: boolean
}

export function useAvgCharacterData(): {
  data: AvgCharacterData | null
  isLoading: boolean
  error: string | null
} {
  const ready = useDataSourceStore((s) => s.status === 'ready' && s.activeSource !== null)
  const source = useDataSourceStore((s) => s.activeSource)

  const q = useQuery({
    queryKey: ['avg-character', source?.id ?? 'none'],
    queryFn: async (): Promise<AvgCharacterData> => {
      if (source?.getAvgCharacter !== undefined) {
        try {
          const doc = await source.getAvgCharacter()
          return { rows: buildAvgCharacterRows(doc.records), raw: true }
        } catch {
          // 老数据包不含 avg-character.json —— 退回说话人名字表
        }
      }
      if (source?.getSpeakers !== undefined) {
        const doc = await source.getSpeakers()
        const records = Object.entries(doc.names).map(([id, name]) => ({ id, name }))
        return { rows: buildAvgCharacterRows(records), raw: false }
      }
      throw new Error('该数据包不含 AvgCharacter 角色表')
    },
    enabled: ready,
  })

  return {
    data: q.data ?? null,
    isLoading: q.isLoading,
    error: q.error instanceof Error ? q.error.message : null,
  }
}

export function useChapterRows(): {
  rows: ChapterRow[]
  isLoading: boolean
  error: string | null
} {
  const ready = useDataSourceStore((s) => s.status === 'ready' && s.activeSource !== null)
  const source = useDataSourceStore((s) => s.activeSource)
  const collectionsQ = useCollections()

  const textQ = useQuery({
    queryKey: ['mapping-chapter-text', source?.id ?? 'none'],
    queryFn: async () => {
      const load = async (name: string): Promise<Record<string, string>> => {
        if (source?.getTextTable === undefined) return {}
        try {
          return await source.getTextTable('zh-CN', name)
        } catch {
          // 该表缺失时不阻断整页
          return {}
        }
      }
      const [storyChapter, storySetChapter, chapter] = await Promise.all([
        load('StoryChapter'),
        load('StorySetChapter'),
        load('Chapter'),
      ])
      return { storyChapter, storySetChapter, chapter }
    },
    enabled: ready,
  })

  const rows = useMemo(
    () =>
      buildChapterRows(collectionsQ.data ?? [], {
        storyChapter: foldChapterTable(textQ.data?.storyChapter ?? {}, 'StoryChapter'),
        storySetChapter: foldChapterTable(textQ.data?.storySetChapter ?? {}, 'StorySetChapter'),
        chapter: foldChapterTable(textQ.data?.chapter ?? {}, 'Chapter'),
      }),
    [collectionsQ.data, textQ.data],
  )

  const error =
    collectionsQ.error instanceof Error
      ? collectionsQ.error.message
      : textQ.error instanceof Error
        ? textQ.error.message
        : null

  return {
    rows,
    isLoading: collectionsQ.isLoading || textQ.isLoading,
    error,
  }
}
