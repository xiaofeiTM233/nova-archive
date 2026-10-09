import { useQuery } from '@tanstack/react-query'

import { useDataSourceStore } from '@/core/store/dataSourceStore'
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

export function useStory(ref: StoryRef | null) {
  const ready = useSourceReady()
  const source = useDataSourceStore((s) => s.activeSource)
  return useQuery<Story>({
    queryKey: ['story', source?.id ?? 'none', ref?.id ?? 'none'],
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
