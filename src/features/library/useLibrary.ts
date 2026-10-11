import { useEffect } from 'react'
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
