import { useMemo } from 'react'

import type { Contact, StoryRef } from '../../core/data/types'
import { useContacts, useStoryIndex } from '../library/useLibrary'

export interface HeartlinkChapter {
  storyId: string
  title: string
  order: string
  commandCount: number
}

export interface HeartlinkConversation {
  contact: Contact
  speakerId: string
  chapters: HeartlinkChapter[]
}

const EMPTY_CONTACT = (id: string): Contact => ({
  id,
  kind: 'character',
  name: id,
  signature: '',
  landmark: '',
})

/** 由 篇目(entry=phone) + 联系人 派生心链目录（docs/data-model.md §4.6）。 */
export function useHeartlinkCatalog(): {
  conversations: HeartlinkConversation[]
  loaded: boolean
} {
  const storyIndexData = useStoryIndex().data
  const contactsQ = useContacts()
  const contactsData = contactsQ.data?.contacts

  return useMemo(() => {
    const storyIndex = storyIndexData ?? []
    const contacts = contactsData ?? []
    const map = new Map<string, HeartlinkConversation>()
    for (const ref of storyIndex as StoryRef[]) {
      if (ref.entry !== 'phone') continue
      const cid = ref.contactId ?? ref.ownerId ?? ''
      if (cid === '') continue
      const contact = contacts.find((c) => c.id === cid) ?? EMPTY_CONTACT(cid)
      const conv = map.get(cid) ?? {
        contact,
        speakerId: contact.speakerIds?.[0] ?? 'avg1_' + cid,
        chapters: [],
      }
      conv.chapters.push({
        storyId: ref.id,
        title: ref.title || ref.id,
        order: ref.orderLabel ?? ref.id,
        commandCount: ref.commandCount ?? 0,
      })
      map.set(cid, conv)
    }
    const conversations = [...map.values()].sort((a, b) => {
      const na = Number(a.contact.id)
      const nb = Number(b.contact.id)
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb
      return a.contact.id.localeCompare(b.contact.id)
    })
    return { conversations, loaded: contactsData !== undefined }
  }, [storyIndexData, contactsData, contactsQ.isSuccess])
}
