/**
 * 数据源实现 —— 本地导入与远程配置共用一套「读 JSON + 校验 + 缓存」管线。
 *
 * - RemoteSource：托管在任意静态站点（GitHub Pages / Cloudflare Pages / OSS）的数据包
 * - pickLocalDirectory：File System Access API 目录授权（Chromium 系）
 * - createFileMapSource：webkitdirectory 文件选择（全平台兜底）
 *
 * 差异只在「如何按路径拿到文件内容」，读取/校验/缓存逻辑全部复用。
 */
import {
  cacheGet,
  cacheGetStory,
  cachePut,
  cachePutStory,
} from '@/core/data/cache'
import {
  checkSchemaVersion,
  validateManifest,
  validateStory,
} from '@/core/data/schema'
import type {
  AvgCharacterDoc,
  Collection,
  ContactsDoc,
  DataPackageManifest,
  DataSource,
  Locale,
  MainlineChapter,
  MainlineTopo,
  SexWordsDoc,
  SpeakersDoc,
  Story,
  StoryRef,
} from '@/core/data/types'

type ReadJson = (path: string) => Promise<unknown>
type ReadText = (path: string) => Promise<string>

export interface PackageSourceOptions {
  id: string
  name: string
  kind: 'remote' | 'local'
  readJson: ReadJson
  readText?: ReadText
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '')
}

class PackageSource implements DataSource {
  readonly kind: 'remote' | 'local'
  readonly id: string
  readonly name: string

  private readonly readJson: ReadJson
  private readonly readText?: ReadText
  private manifestPromise: Promise<DataPackageManifest> | null = null

  constructor(opts: PackageSourceOptions) {
    this.id = opts.id
    this.name = opts.name
    this.kind = opts.kind
    this.readJson = opts.readJson
    this.readText = opts.readText
  }

  private async fetchJsonCached(path: string): Promise<unknown> {
    // 缓存 key 掺入数据包版本/构建时间：数据包重建后自动失效，不再吃到旧 JSON
    const manifest = await this.getManifest()
    const key = `${this.id}:${manifest.version}:${manifest.generatedAt}:${path}`
    const cached = await cacheGet<unknown>(key)
    if (cached !== undefined) return cached
    const json = await this.readJson(path)
    await cachePut(key, json)
    return json
  }

  async getManifest(): Promise<DataPackageManifest> {
    this.manifestPromise ??= (async () => {
      let json: unknown
      try {
        json = await this.readJson('manifest.json')
      } catch (err) {
        throw new Error(
          `无法读取 manifest.json：${err instanceof Error ? err.message : String(err)}`,
          { cause: err },
        )
      }
      const result = validateManifest(json)
      if (!result.ok) {
        throw new Error(`manifest.json 校验失败：\n- ${result.errors.join('\n- ')}`)
      }
      const versionError = checkSchemaVersion(result.value)
      if (versionError) throw new Error(versionError)
      return result.value
    })()
    try {
      return await this.manifestPromise
    } catch (err) {
      this.manifestPromise = null // 失败不缓存，允许重试
      throw err
    }
  }

  async getCollections(): Promise<Collection[]> {
    const manifest = await this.getManifest()
    const json = await this.fetchJsonCached(manifest.paths.collections)
    return (json as { collections?: Collection[] }).collections ?? []
  }

  async getStoryIndex(): Promise<StoryRef[]> {
    const manifest = await this.getManifest()
    const json = await this.fetchJsonCached(manifest.paths.storyIndex)
    return (json as { stories?: StoryRef[] }).stories ?? []
  }

  async getStory(idOrRef: string | StoryRef): Promise<Story> {
    const ref = typeof idOrRef === 'string' ? await this.resolveRef(idOrRef) : idOrRef
    const file = normalizePath(ref.file)

    const cached = await cacheGetStory<Story>(this.id, ref.id)
    if (cached) return cached

    const json = await this.readJson(file)
    const result = validateStory(json)
    if (!result.ok) {
      throw new Error(`剧本 ${ref.id}（${file}）校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    await cachePutStory(this.id, ref.id, result.value)
    return result.value
  }

  async getSpeakers(): Promise<SpeakersDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.speakers) throw new Error('该数据包不含说话人名字表')
    return (await this.fetchJsonCached(manifest.paths.speakers)) as SpeakersDoc
  }

  async getAvgCharacter(): Promise<AvgCharacterDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.avgCharacter) throw new Error('该数据包不含 AvgCharacter 角色表')
    const doc = (await this.fetchJsonCached(manifest.paths.avgCharacter)) as AvgCharacterDoc
    return { records: Array.isArray(doc.records) ? doc.records : [] }
  }

  async getContacts(): Promise<ContactsDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.contacts) throw new Error('该数据包不含联系人表')
    return (await this.fetchJsonCached(manifest.paths.contacts)) as ContactsDoc
  }

  async getSexWords(): Promise<SexWordsDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.sexWords) throw new Error('该数据包不含性别代词表')
    return (await this.fetchJsonCached(manifest.paths.sexWords)) as SexWordsDoc
  }

  async getTextTable(locale: Locale, name: string): Promise<Record<string, string>> {
    const manifest = await this.getManifest()
    if (!manifest.paths.textDir) throw new Error('该数据包不含文本表')
    const base = manifest.paths.textDir.replace(/\/$/, '')
    return (await this.fetchJsonCached(
      `${base}/${locale}/${name}.json`,
    )) as Record<string, string>
  }

  async getMainlineTopo(): Promise<MainlineTopo> {
    try {
      const json = await this.fetchJsonCached('catalog/mainline-topo.json')
      return (json as { chapters?: MainlineChapter[] }).chapters !== undefined
        ? (json as MainlineTopo)
        : { chapters: [] }
    } catch {
      return { chapters: [] } // 数据包不含线路图时优雅降级
    }
  }

  async getSearchIndex(): Promise<{ docs: unknown[] } | null> {
    const manifest = await this.getManifest()
    if (!manifest.capabilities.search || !manifest.paths.searchIndex) return null
    try {
      const json = await this.fetchJsonCached(manifest.paths.searchIndex)
      const docs = (json as { docs?: unknown[] }).docs
      return Array.isArray(docs) && docs.length > 0 ? { docs } : null
    } catch {
      return null // 预置索引缺失时回退运行时建索引
    }
  }

  /** 预留给 Lua 输入源（Phase 1 解析器接入） */
  readRaw(path: string): Promise<string> {
    if (!this.readText) throw new Error('该数据源不支持读取原始文本')
    return this.readText(path)
  }

  private async resolveRef(id: string): Promise<StoryRef> {
    const index = await this.getStoryIndex()
    const ref = index.find((r) => r.id === id)
    if (!ref) throw new Error(`篇目不存在：${id}`)
    return ref
  }
}

/* ------------------------------------------------------------------ */
/* 文件访问器                                                           */
/* ------------------------------------------------------------------ */

/** 拉取响应体并校验：HTML（404 页/SPA fallback）给出可读错误，而不是 JSON 解析报错 */
async function fetchBody(url: string, as: 'json' | 'text'): Promise<string> {
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000) })
  } catch (err) {
    throw new Error(
      `无法连接数据包服务器（${url}）：${err instanceof Error ? err.message : String(err)}` +
        (url.includes('localhost') ? '——请先运行 npm run serve:data' : ''),
      { cause: err },
    )
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}（${url}）`)
  const text = await res.text()
  const head = text.trimStart().slice(0, 20).toLowerCase()
  if (head.startsWith('<!doctype') || head.startsWith('<html')) {
    throw new Error(
      `该地址返回的是网页而非数据包（${url}）——数据包服务器未运行，或 URL 指向的不是 manifest.json 所在目录`,
    )
  }
  if (as === 'json') {
    try {
      JSON.parse(text)
    } catch (err) {
      throw new Error(`响应不是有效 JSON（${url}）：${err instanceof Error ? err.message : String(err)}`, { cause: err })
    }
    return text
  }
  return text
}

async function fetchJson(url: string): Promise<unknown> {
  return JSON.parse(await fetchBody(url, 'json')) as unknown
}

async function fetchText(url: string): Promise<string> {
  return fetchBody(url, 'text')
}

/**
 * 远程数据包：baseUrl 指向 manifest.json 所在目录。
 *
 * `id` 可覆盖默认的 `remote:<url>`——内置数据源要用出厂 id 注册，
 * 这样列表判等与顶栏状态才认得出「同一行」。**必须在这里传入**：
 * `PackageSource` 是 class 实例，事后展开复制会丢掉原型上的方法。
 */
export function createRemoteSource(baseUrl: string, name?: string, id?: string): DataSource {
  const root = baseUrl.replace(/\/+$/, '')
  return new PackageSource({
    id: id ?? `remote:${root}`,
    name: name ?? root,
    kind: 'remote',
    readJson: (path) => fetchJson(`${root}/${normalizePath(path)}`),
    readText: (path) => fetchText(`${root}/${normalizePath(path)}`),
  })
}

/** 目录句柄递归取文件（File System Access API） */
async function readJsonFromDirectory(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<unknown> {
  const segments = normalizePath(path).split('/')
  const fileName = segments.pop()
  if (!fileName) throw new Error(`非法路径：${path}`)
  let dir = root
  for (const seg of segments) {
    dir = await dir.getDirectoryHandle(seg)
  }
  const fileHandle = await dir.getFileHandle(fileName)
  const file = await fileHandle.getFile()
  return JSON.parse(await file.text())
}

function getDirectoryPicker():
  | ((opts?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandle>)
  | null {
  if (typeof window === 'undefined' || !('showDirectoryPicker' in window)) return null
  return (
    window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandle>
    }
  ).showDirectoryPicker ?? null
}

/** 当前浏览器是否支持目录授权（设置页据此显示对应入口） */
export function supportsDirectoryPicker(): boolean {
  return getDirectoryPicker() !== null
}

/** 本地数据包：目录授权。返回 null 表示当前浏览器不支持 */
export async function pickLocalDirectory(): Promise<DataSource | null> {
  const picker = getDirectoryPicker()
  if (!picker) return null
  const dir = await picker({ mode: 'read' })
  return new PackageSource({
    id: `local:dir:${dir.name}`,
    name: dir.name,
    kind: 'local',
    readJson: (path) => readJsonFromDirectory(dir, path),
  })
}

/** 本地数据包：文件选择兜底（webkitdirectory），全平台可用 */
export function createFileMapSource(files: File[], name = '本地导入'): DataSource {
  const map = new Map<string, File>()
  for (const file of files) {
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    map.set(normalizePath(rel).replace(/^[^/]+\//, ''), file) // 去掉顶层目录前缀
  }
  return new PackageSource({
    id: `local:files:${name}:${map.size}`,
    name,
    kind: 'local',
    readJson: async (path) => {
      const file = map.get(normalizePath(path))
      if (!file) throw new Error(`文件不存在：${path}`)
      return JSON.parse(await file.text())
    },
    readText: async (path) => {
      const file = map.get(normalizePath(path))
      if (!file) throw new Error(`文件不存在：${path}`)
      return file.text()
    },
  })
}
