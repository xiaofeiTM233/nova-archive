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

/**
 * 单篇剧本（体积大、按需）。
 * `scope` 是数据源命名空间（`数据源 id:版本:构建时间`），必须含数据包版本——
 * 否则数据包重建后旧剧本永远命中，出现「目录是新的、正文是旧的」。
 * 该前缀仍以 `数据源 id:` 开头，`cacheClearSource` 的前缀匹配照常命中。
 */
export async function cachePutStory(scope: string, storyId: string, value: unknown): Promise<void> {
  const db = await getDB()
  await db.put('stories', value, `${scope}:${storyId}`)
}

export async function cacheGetStory<T>(scope: string, storyId: string): Promise<T | undefined> {
  const db = await getDB()
  return (await db.get('stories', `${scope}:${storyId}`)) as T | undefined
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

/* ------------------------------------------------------------------ */
/* 缓存统计与清理（设置页「存储」分区使用）                              */
/* ------------------------------------------------------------------ */

export interface CacheStats {
  /** 键值区条目数（manifest / collections / speakers…） */
  kv: number
  /** 已缓存篇目数 */
  stories: number
  /** 已缓存检索索引数（每数据源一份） */
  search: number
  /** 合计条目数 */
  total: number
  /** 粗估字节数（`JSON.stringify` 计，结构化克隆的大小无法精确获取） */
  approxBytes: number
  /** 分区字节数：设置页据此画占用构成条 */
  bytes: CacheStatsBytes
}

export interface CacheStatsBytes {
  kv: number
  stories: number
  search: number
}

function approxBytesOf(value: unknown): number {
  try {
    const text = JSON.stringify(value)
    // 中文字符按 UTF-8 3 字节算，比 `text.length`（UTF-16 码元）更接近实际
    if (text === undefined) return 0
    let bytes = 0
    for (const ch of text) {
      const code = ch.codePointAt(0) ?? 0
      bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
    }
    return bytes
  } catch {
    return 0
  }
}

/** 统计 IndexedDB 里已缓存的数据量；数据库打不开（隐私模式等）时返回 null。 */
export async function cacheStats(): Promise<CacheStats | null> {
  try {
    const db = await getDB()
    const tx = db.transaction(['kv', 'stories', 'search'], 'readonly')
    const kv = tx.objectStore('kv')
    const stories = tx.objectStore('stories')
    const search = tx.objectStore('search')
    let kvCount = 0
    let storyCount = 0
    let searchCount = 0
    let kvBytes = 0
    let storyBytes = 0
    let searchBytes = 0
    let cursor = await kv.openCursor()
    while (cursor) {
      kvCount += 1
      kvBytes += approxBytesOf(cursor.value)
      cursor = await cursor.continue()
    }
    let sCursor = await stories.openCursor()
    while (sCursor) {
      storyCount += 1
      storyBytes += approxBytesOf(sCursor.value)
      sCursor = await sCursor.continue()
    }
    let qCursor = await search.openCursor()
    while (qCursor) {
      searchCount += 1
      searchBytes += approxBytesOf(qCursor.value)
      qCursor = await qCursor.continue()
    }
    await tx.done
    return {
      kv: kvCount,
      stories: storyCount,
      search: searchCount,
      total: kvCount + storyCount + searchCount,
      approxBytes: kvBytes + storyBytes + searchBytes,
      bytes: { kv: kvBytes, stories: storyBytes, search: searchBytes },
    }
  } catch {
    return null
  }
}

/** 清空全部缓存（三个 object store 一次事务）。不可逆。 */
export async function cacheClearAll(): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(['kv', 'stories', 'search'], 'readwrite')
  await Promise.all([
    tx.objectStore('kv').clear(),
    tx.objectStore('stories').clear(),
    tx.objectStore('search').clear(),
  ])
  await tx.done
}

/** 运行时 Cache Storage 名单：数据包 / 素材 / 字体（应用壳预缓存不在此列）。 */
export const RUNTIME_CACHE_NAMES = ['nova-data', 'nova-assets', 'nova-fonts'] as const

export interface RuntimeCacheStats {
  entries: number
  /** `Content-Length` 缺失时按 0 计，只能算个大概 */
  bytes: number
  available: boolean
}

/** 统计运行时 Cache Storage 用量；浏览器不支持或权限受限时返回 available=false。 */
export async function runtimeCacheStats(): Promise<RuntimeCacheStats> {
  if (typeof caches === 'undefined') return { entries: 0, bytes: 0, available: false }
  let entries = 0
  let bytes = 0
  try {
    for (const name of RUNTIME_CACHE_NAMES) {
      if (!(await caches.has(name))) continue
      const cache = await caches.open(name)
      for (const request of await cache.keys()) {
        entries += 1
        const response = await cache.match(request)
        const length = Number(response?.headers.get('content-length') ?? 0)
        if (Number.isFinite(length) && length > 0) bytes += length
      }
    }
  } catch {
    return { entries, bytes, available: false }
  }
  return { entries, bytes, available: true }
}

/** 只清运行时缓存（数据包 JSON / 素材 PNG / 字体），保留应用壳预缓存。 */
export async function clearRuntimeCaches(): Promise<void> {
  if (typeof caches === 'undefined') return
  await Promise.all(RUNTIME_CACHE_NAMES.map((name) => caches.delete(name)))
}
