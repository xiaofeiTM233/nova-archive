import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { BUILTIN_SOURCES } from '@/core/data/sources/builtin'
import { createRemoteSource } from '@/core/data/sources'
import type { DataPackageManifest, Diagnostic } from '@/core/data/types'
import type { DataSource } from '@/core/data/data-source'

/** 一条远程数据源。`url` 是主键，因此改名不会丢连接状态。 */
export interface RemoteSourceConfig {
  url: string
  name?: string
}

/**
 * 列表里的一行。内置源不是另一种东西，只是「URL 已填好、不可删」的行，
 * 所以两者共用同一个模型，UI 才能画成同一张可编辑表格。
 */
export interface SourceEntry extends RemoteSourceConfig {
  /** 内置源的非空 id；远程源为 undefined */
  builtinId?: string
  /** 内置源行：URL 不可改、不可删 */
  readonly?: boolean
  /** 该行正被连接（失败时保留，供重试） */
  failed?: boolean
}

const normUrl = (url: string): string => url.trim().replace(/\/+$/, '')

/** 连接判等：内置源按 id 比（用户可能改了地址），远程源按 URL 比。 */
export function isSameEntry(entry: SourceEntry, active: DataSource | null): boolean {
  if (active === null) return false
  if (entry.builtinId !== undefined) return active.id === entry.builtinId
  return active.id === `remote:${normUrl(entry.url)}`
}

/** `lastActive` 里内置源的前缀；远程源没有前缀。 */
export const BUILTIN_PREFIX = 'builtin:'

/** 合并内置源与用户配置的远程源，内置排在前面。 */
export function selectEntries(
  remoteSources: RemoteSourceConfig[],
  builtinOverrides: Record<string, RemoteSourceConfig> = {},
): SourceEntry[] {
  return [
    ...BUILTIN_SOURCES.map((b) => {
      const o = builtinOverrides[b.id]
      return {
        builtinId: b.id,
        url: o?.url !== undefined && o.url.trim() !== '' ? o.url : b.url,
        name: o?.name !== undefined && o.name.trim() !== '' ? o.name : b.name,
        readonly: true,
      }
    }),
    ...remoteSources.map((r) => ({ url: r.url, name: r.name })),
  ]
}

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

// 每次激活递增；异步响应回来时只有仍属于本次激活才允许写状态
let activationToken = 0

interface DataSourceState {
  /** 已配置的远程数据源（持久化）。内置源不在此列表——见 `selectEntries` */
  remoteSources: RemoteSourceConfig[]
  /** 内置源的地址 / 名称覆盖（持久化；为空表示用出厂值） */
  builtinOverrides: Record<string, RemoteSourceConfig>
  /**
   * 上次激活的数据源（持久化；启动时自动重连）。
   * 远程源记归一化后的 url，内置源记 `builtin:<id>`。
   */
  lastActive: string | null
  /**
   * 首次启动是否连默认内置源（持久化）。
   * 用户主动断开或自己选过源就置 false，否则 `lastActive` 为空时会被默认源反复接管。
   */
  autoConnect: boolean
  /** 当前生效的数据源（不持久化实例） */
  activeSource: DataSource | null
  manifest: DataPackageManifest | null
  status: LoadStatus
  error: string | null
  diagnostics: Diagnostic[]

  /**
   * 新增或更新一条远程源。URL 已存在时只改名称（不重复插入）。
   * @returns 归一化后的 url
   */
  addRemote(url: string, name?: string): string
  /** 改名（URL 是主键，所以改名不需要重建连接） */
  renameRemote(url: string, name?: string): void
  /** 改地址；若旧地址正是当前连接，会断开以免状态与列表不符 */
  updateRemoteUrl(oldUrl: string, nextUrl: string): void
  removeRemote(url: string): void
  /** 覆盖内置源的地址 / 名称；传 undefined 恢复出厂值 */
  setBuiltinOverride(id: string, patch: RemoteSourceConfig | undefined): void
  /** 连接远程源；失败时抛出错误（同时写入 `error`/`status`，两处都可感知） */
  activateRemote(url: string, name?: string): Promise<void>
  /** 连接内置源（按 id，地址取覆盖值或出厂值） */
  activateBuiltin(id: string): Promise<void>
  /** 激活任意数据源；成功返回 void，失败抛错——调用方据此给出操作反馈 */
  activate(source: DataSource): Promise<void>
  /** 激活本地数据源并记住它的 id，刷新后由 SourceAutoLoader 恢复 */
  activateLocal(source: DataSource): Promise<void>
  /** 重拉当前数据源的 manifest（数据包更新后用），不清空已加载内容直到成功 */
  reconnect(): Promise<void>
  deactivate(): void
  clearError(): void
  pushDiagnostics(items: Diagnostic[]): void
}

export const useDataSourceStore = create<DataSourceState>()(
  persist(
    (set, get) => ({
      remoteSources: [],
      builtinOverrides: {},
      lastActive: null,
      autoConnect: true,
      activeSource: null,
      manifest: null,
      status: 'idle',
      error: null,
      diagnostics: [],

      addRemote(url, name) {
        const trimmed = normUrl(url)
        if (!trimmed) return ''
        // 传空串 = 清掉备注名；完全不传 = 保留原名（连接时常常只带 URL）
        const clean = name === undefined ? undefined : name.trim()
        set((s) => ({
          remoteSources: s.remoteSources.some((r) => r.url === trimmed)
            ? s.remoteSources.map((r) =>
                r.url === trimmed ? { url: trimmed, name: clean === '' ? r.name : clean } : r,
              )
            : [...s.remoteSources, { url: trimmed, name: clean === '' ? undefined : clean }],
        }))
        return trimmed
      },

      renameRemote(url, name) {
        const trimmed = normUrl(url)
        const clean = name?.trim() ?? ''
        set((s) => ({
          remoteSources: s.remoteSources.map((r) =>
            r.url === trimmed ? { url: r.url, name: clean || undefined } : r,
          ),
        }))
      },

      updateRemoteUrl(oldUrl, nextUrl) {
        const from = normUrl(oldUrl)
        const to = normUrl(nextUrl)
        if (!to || from === to) return
        // 地址改成另一条已有条目：合并成一条（保留这一条的备注名），
        // 否则列表里会出现两行同样的地址，而实际上只有一个键。
        const mergeName =
          get().remoteSources.find((r) => r.url === from)?.name ??
          get().remoteSources.find((r) => r.url === to)?.name
        // 改的正是当前连接时也要让在途激活作废
        if (get().activeSource?.id === `remote:${from}`) activationToken += 1
        set((s) => {
          const rest = s.remoteSources.filter((r) => r.url !== from && r.url !== to)
          return {
            remoteSources: [...rest, { url: to, name: mergeName }],
            // 改的正是当前连接：断开，否则列表说 A、实际连 B
            ...(s.activeSource?.id === `remote:${from}`
              ? { activeSource: null, manifest: null, status: 'idle' as const, error: null, diagnostics: [] }
              : {}),
            ...(s.lastActive === from ? { lastActive: null } : {}),
          }
        })
      },

      removeRemote(url) {
        const trimmed = normUrl(url)
        set((s) => ({
          remoteSources: s.remoteSources.filter((r) => r.url !== trimmed),
        }))
        if (get().activeSource?.id === `remote:${trimmed}`) {
          get().deactivate()
        }
      },

      setBuiltinOverride(id, patch) {
        const prev = get().builtinOverrides[id]
        set((s) => {
          const next = { ...s.builtinOverrides }
          if (patch === undefined) delete next[id]
          else next[id] = patch
          return { builtinOverrides: next }
        })
        // 内置源用出厂 id 注册，改地址后旧连接不会自己跟着变——断开，让用户重新选。
        if (patch !== undefined && get().activeSource?.id === id) {
          const preset = BUILTIN_SOURCES.find((b) => b.id === id)
          const before = prev?.url ?? preset?.url ?? ''
          const after = patch.url ?? before
          if (normUrl(after) !== normUrl(before)) get().deactivate()
        }
      },

      async activateRemote(url, name) {
        get().addRemote(url, name)
        const norm = normUrl(url)
        const source = createRemoteSource(url, name)
        try {
          await get().activate(source)
          if (get().activeSource === source) set({ lastActive: norm }) // 仅成功且仍当前时记住
        } catch (err) {
          if (get().activeSource === null || get().activeSource === source) {
            // 用户已经自己选过源，失败就停在错误态重试，下次启动不退回默认源
            set({ lastActive: null, autoConnect: false })
          }
          throw err
        }
      },

      async activateBuiltin(id) {
        const preset = BUILTIN_SOURCES.find((b) => b.id === id)
        if (preset === undefined) throw new Error(`未知的内置数据源：${id}`)
        const override = get().builtinOverrides[id]
        const url =
          override?.url !== undefined && override.url.trim() !== '' ? override.url : preset.url
        const name =
          override?.name !== undefined && override.name.trim() !== '' ? override.name : preset.name
        // 用内置 id 顶替生成出来的 `remote:…`，列表判等与顶栏状态才认得出是同一条。
        // id 必须在这里传入构造函数——`PackageSource` 是 class 实例，
        // 事后对象展开复制会丢掉原型上的方法（getManifest 等）。
        const source = createRemoteSource(url, name, preset.id)
        await get().activate(source)
        if (get().activeSource === source) set({ lastActive: BUILTIN_PREFIX + preset.id })
      },

      async activate(source) {
        const token = ++activationToken
        set({
          status: 'loading',
          error: null,
          manifest: null,
          diagnostics: [],
          activeSource: source,
        })
        try {
          const manifest = await source.getManifest()
          // 请求期间用户已切到别的数据源：丢弃这次迟到的结果
          if (token !== activationToken) return
          set({ status: 'ready', manifest })
        } catch (err) {
          // 已被新请求取代的失败不能再把当前连接打成 error
          if (token !== activationToken) return
          const message = err instanceof Error ? err.message : String(err)
          set({ status: 'error', error: message, activeSource: null })
          // 向上抛：设置页等调用方要能给出「连接失败」的反馈，而不是只留一行静态错误
          throw new Error(message, { cause: err })
        }
      },

      async activateLocal(source) {
        await get().activate(source)
        if (get().activeSource === source) set({ lastActive: source.id })
      },

      async reconnect() {
        const current = get().activeSource
        if (current === null) throw new Error('当前没有已连接的数据源')
        const token = activationToken
        try {
          // 必须走 refresh：getManifest 成功后 promise 一直缓着，
          // 直接调它只会把连接时那份旧 manifest 再 set 一遍，数据包更新了也拉不到
          const manifest = await (current.refresh?.() ?? current.getManifest())
          if (token !== activationToken || get().activeSource !== current) return
          set({ status: 'ready', manifest, error: null })
        } catch (err) {
          if (token !== activationToken || get().activeSource !== current) return
          const message = err instanceof Error ? err.message : String(err)
          set({ status: 'error', error: message })
          throw new Error(message, { cause: err })
        }
      },

      deactivate() {
        activationToken += 1
        set({
          activeSource: null,
          manifest: null,
          status: 'idle',
          error: null,
          diagnostics: [],
          lastActive: null,
          autoConnect: false,
        })
      },

      clearError() {
        set({ error: null })
      },

      pushDiagnostics(items) {
        set((s) => ({ diagnostics: [...s.diagnostics, ...items] }))
      },
    }),
    {
      name: 'nova-archive:data-sources',
      version: 4,
      // v1 只有 remoteSources / lastActive；新增字段由这一处补默认值，
      // 老用户的已保存列表不丢。
      migrate: (persisted) => {
        const prev = persisted as Partial<DataSourceState> | undefined
        return {
          remoteSources: prev?.remoteSources ?? [],
          builtinOverrides: prev?.builtinOverrides ?? {},
          lastActive: prev?.lastActive ?? null,
          autoConnect: prev?.autoConnect ?? true,
        } as DataSourceState
      },
      partialize: (s) => ({
        remoteSources: s.remoteSources,
        builtinOverrides: s.builtinOverrides,
        lastActive: s.lastActive,
        autoConnect: s.autoConnect,
      }),
    },
  ),
)
