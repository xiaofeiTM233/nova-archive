// 数据包源基类：本地导入与远程配置共用同一套「读 JSON + 校验 + 缓存」管线，
// 差异只在「如何按路径拿到文件内容」，读取/校验/缓存逻辑全部复用。
import {
  cacheGet,
  cacheGetStory,
  cachePut,
  cachePutStory,
} from '@/core/data/cache'
import {
  checkSchemaVersion,
  validateActivityThemes,
  validateAvgCharacter,
  validateCollections,
  validateContacts,
  validateDiagnostics,
  validateMainlineTopo,
  validateManifest,
  validateSexWords,
  validateSpeakers,
  validateStory,
  validateStoryIndex,
} from '@/core/data/schema'
import type { ActivityThemeDoc, AvgCharacterDoc, Collection, ContactsDoc, DataPackageManifest, DiagnosticsDoc, Locale, MainlineTopo, SexWordsDoc, SpeakersDoc, Story, StoryRef } from '@/core/data/types'
import { decodeSearchPreset } from '@/core/passes/beats'
import type { DataSource } from '@/core/data/data-source'

export type ReadJson = (path: string) => Promise<unknown>
export type ReadText = (path: string) => Promise<string>

export interface PackageSourceOptions {
  id: string
  name: string
  kind: 'remote' | 'local'
  readJson: ReadJson
  readText?: ReadText
  /** 绕过缓存重读 manifest（远程源提供；缺省时 refresh 退化为普通重读） */
  readManifestFresh?: () => Promise<unknown>
}

export function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '')
}

/**
 * 缓存降级：配额满、隐私模式、浏览器清理策略下 IndexedDB 读写都会抛错，
 * 而数据本身此时可能已经读到并校验通过。缓存只是加速手段，不应连累读取本身失败。
 */
async function putQuietly(write: () => Promise<void>): Promise<void> {
  try {
    await write()
  } catch {
// 写不进缓存就跳过，下次重新拉取
  }
}

/** 读缓存失败（库打不开 / 事务异常）等同于未命中，回退到真实拉取。 */
async function getQuietly<T>(read: () => Promise<T | undefined>): Promise<T | undefined> {
  try {
    return await read()
  } catch {
    return undefined
  }
}

// 只有「文件不存在」才允许可选数据降级，网络错误和校验错误继续向上抛
function isMissingFileError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return /404|not found|not be found|不存在|未找到/i.test(message)
}

export class PackageSource implements DataSource {
  readonly kind: 'remote' | 'local'
  readonly id: string
  readonly name: string

  private readonly readJson: ReadJson
  private readonly readText?: ReadText
  private readonly readManifestFresh?: () => Promise<unknown>
  private manifestPromise: Promise<DataPackageManifest> | null = null

  constructor(opts: PackageSourceOptions) {
    this.id = opts.id
    this.name = opts.name
    this.kind = opts.kind
    this.readJson = opts.readJson
    this.readText = opts.readText
    this.readManifestFresh = opts.readManifestFresh
  }

  private async fetchJsonCached(path: string): Promise<unknown> {
    const manifest = await this.getManifest()
    const key = `${this.id}:${manifest.version}:${manifest.generatedAt}:${path}`
    const cached = await getQuietly(() => cacheGet<unknown>(key))
    if (cached !== undefined) return cached
    const json = await this.readJson(path)
    await putQuietly(() => cachePut(key, json))
    return json
  }

  // 剧本缓存的命名空间：与 fetchJsonCached 的 key 同口径，数据包重建后旧剧本自然失效
  private async storyScope(): Promise<string> {
    const manifest = await this.getManifest()
    return `${this.id}:${manifest.version}:${manifest.generatedAt}`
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
// 失败不缓存，允许重试
      this.manifestPromise = null
      throw err
    }
  }

  /**
   * 丢掉已缓存的 manifest 重新读取，供「重新加载数据包」使用。
   * `getManifest` 成功后 promise 永不清空（那是同一次连接内的去重），
   * 不先清掉的话 `reconnect()` 拿到的还是连接时的旧 manifest，按钮等于空转。
   * 远程源还要绕过 Service Worker 的 nova-data 缓存，否则重读仍会命中旧条目。
   */
  async refresh(): Promise<DataPackageManifest> {
    this.manifestPromise = null
    if (this.readManifestFresh !== undefined) {
      const raw = await this.readManifestFresh()
      const result = validateManifest(raw)
      if (!result.ok) throw new Error(`manifest.json 校验失败：\n- ${result.errors.join('\n- ')}`)
      const versionError = checkSchemaVersion(result.value)
      if (versionError) throw new Error(versionError)
      // 缓存新的成功结果，后续 getManifest 直接复用
      this.manifestPromise = Promise.resolve(result.value)
      return result.value
    }
    return this.getManifest()
  }

  async getCollections(): Promise<Collection[]> {
    const manifest = await this.getManifest()
    const json = await this.fetchJsonCached(manifest.paths.collections)
    const result = validateCollections(json)
    if (!result.ok) {
      throw new Error(`${manifest.paths.collections} 校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    return result.value
  }

  async getStoryIndex(): Promise<StoryRef[]> {
    const manifest = await this.getManifest()
    const json = await this.fetchJsonCached(manifest.paths.storyIndex)
    const result = validateStoryIndex(json)
    if (!result.ok) {
      throw new Error(`${manifest.paths.storyIndex} 校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    return result.value
  }

  async getStory(idOrRef: string | StoryRef): Promise<Story> {
    const ref = typeof idOrRef === 'string' ? await this.resolveRef(idOrRef) : idOrRef
    const file = normalizePath(ref.file)

    const scope = await this.storyScope()
    const cached = await getQuietly(() => cacheGetStory<Story>(scope, ref.id))
    if (cached) return cached

    const json = await this.readJson(file)
    const result = validateStory(json)
    if (!result.ok) {
      throw new Error(`剧本 ${ref.id}（${file}）校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    await putQuietly(() => cachePutStory(scope, ref.id, result.value))
    return result.value
  }

  async getSpeakers(): Promise<SpeakersDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.speakers) throw new Error('该数据包不含说话人名字表')
    const result = validateSpeakers(await this.fetchJsonCached(manifest.paths.speakers))
    if (!result.ok) {
      throw new Error(`${manifest.paths.speakers} 校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    return result.value
  }

  async getAvgCharacter(): Promise<AvgCharacterDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.avgCharacter) throw new Error('该数据包不含 AvgCharacter 角色表')
    const result = validateAvgCharacter(await this.fetchJsonCached(manifest.paths.avgCharacter))
    if (!result.ok) {
      throw new Error(`${manifest.paths.avgCharacter} 校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    return result.value
  }

  async getContacts(): Promise<ContactsDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.contacts) throw new Error('该数据包不含联系人表')
    const result = validateContacts(await this.fetchJsonCached(manifest.paths.contacts))
    if (!result.ok) {
      throw new Error(`${manifest.paths.contacts} 校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    return result.value
  }

  async getSexWords(): Promise<SexWordsDoc> {
    const manifest = await this.getManifest()
    if (!manifest.paths.sexWords) throw new Error('该数据包不含性别代词表')
    const result = validateSexWords(await this.fetchJsonCached(manifest.paths.sexWords))
    if (!result.ok) {
      throw new Error(`${manifest.paths.sexWords} 校验失败：\n- ${result.errors.join('\n- ')}`)
    }
    return result.value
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
      const result = validateMainlineTopo(await this.fetchJsonCached('catalog/mainline-topo.json'))
      if (!result.ok) {
        throw new Error(`catalog/mainline-topo.json 校验失败：\n- ${result.errors.join('\n- ')}`)
      }
      return result.value
    } catch (err) {
      // 仅文件缺失时降级为无线路图，服务器/网络错误必须让页面显示真实原因
      if (isMissingFileError(err)) return { chapters: [] }
      throw err
    }
  }

  async getDiagnostics(): Promise<DiagnosticsDoc> {
    try {
      const result = validateDiagnostics(await this.fetchJsonCached('diagnostics.json'))
      if (!result.ok) return { items: [] }
      return result.value
    } catch {
      // 诊断是可选的：缺失或格式不符都不影响阅读
      return { items: [] }
    }
  }

  async getActivityThemes(): Promise<ActivityThemeDoc> {
    try {
      const result = validateActivityThemes(
        await this.fetchJsonCached('catalog/activity-themes.json'),
      )
      if (!result.ok) {
        throw new Error(`catalog/activity-themes.json 校验失败：\n- ${result.errors.join('\n- ')}`)
      }
      return result.value
    } catch (err) {
      // 数据包不含活动对照表时优雅降级：活动期次不出图，不报错
      if (isMissingFileError(err)) return { themes: [] }
      throw err
    }
  }

  async getSearchIndex(): Promise<{ docs: unknown[] } | null> {
    const manifest = await this.getManifest()
    if (!manifest.capabilities.search || !manifest.paths.searchIndex) return null
    try {
      // 列式行存储与旧版 { docs } 的形态识别都在共享层解码里，字段口径不会两头漂
      const docs = decodeSearchPreset(await this.fetchJsonCached(manifest.paths.searchIndex))
      return docs !== null && docs.length > 0 ? { docs } : null
    } catch {
// 预置索引缺失时回退运行时建索引
      return null
    }
  }

  //  预留给 Lua 输入源（Phase 1 解析器接入）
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
