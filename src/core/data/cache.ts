/**
 * IndexedDB 缓存 —— 已下载数据的离线持久化（PWA 友好）。
 * 结构化克隆存储原始 JSON，按「数据源 id + 资源键」隔离多数据包。
 */
import { openDB, type IDBPDatabase } from 'idb'

interface NovaCacheDB {
  kv: {
    key: string
    value: unknown
  }
  stories: {
    key: string
    value: unknown
  }
  search: {
    key: string
    value: unknown
  }
}

const DB_NAME = 'nova-archive'
const DB_VERSION = 2

let dbPromise: Promise<IDBPDatabase<NovaCacheDB>> | null = null

function getDB(): Promise<IDBPDatabase<NovaCacheDB>> {
  dbPromise ??= openDB<NovaCacheDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv')
      if (!db.objectStoreNames.contains('stories')) db.createObjectStore('stories')
      if (oldVersion < 2 && !db.objectStoreNames.contains('search')) db.createObjectStore('search')
    },
  })
  return dbPromise
}

/** 普通键值（manifest / index / speakers / contacts / collections） */
export async function cachePut(key: string, value: unknown): Promise<void> {
  const db = await getDB()
  await db.put('kv', value, key)
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  const db = await getDB()
  return (await db.get('kv', key)) as T | undefined
}

/** 单篇剧本（体积大、按需） */
export async function cachePutStory(sourceId: string, storyId: string, value: unknown): Promise<void> {
  const db = await getDB()
  await db.put('stories', value, `${sourceId}:${storyId}`)
}

export async function cacheGetStory<T>(sourceId: string, storyId: string): Promise<T | undefined> {
  const db = await getDB()
  return (await db.get('stories', `${sourceId}:${storyId}`)) as T | undefined
}

/** 检索索引持久化（每数据源一份，附指纹校验数据包版本） */
export async function cachePutSearch(sourceId: string, value: unknown): Promise<void> {
  const db = await getDB()
  await db.put('search', value, sourceId)
}

export async function cacheGetSearch<T>(sourceId: string): Promise<T | undefined> {
  const db = await getDB()
  return (await db.get('search', sourceId)) as T | undefined
}

export async function cacheClearSource(sourceId: string): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(['kv', 'stories', 'search'], 'readwrite')
  const kv = tx.objectStore('kv')
  const stories = tx.objectStore('stories')
  const search = tx.objectStore('search')
  let cursor = await kv.openCursor()
  while (cursor) {
    if (typeof cursor.key === 'string' && cursor.key.startsWith(`${sourceId}:`)) {
      await cursor.delete()
    }
    cursor = await cursor.continue()
  }
  let sCursor = await stories.openCursor()
  while (sCursor) {
    if (typeof sCursor.key === 'string' && sCursor.key.startsWith(`${sourceId}:`)) {
      await sCursor.delete()
    }
    sCursor = await sCursor.continue()
  }
  await search.delete(sourceId)
  await tx.done
}
