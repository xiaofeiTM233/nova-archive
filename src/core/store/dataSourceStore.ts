import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { createRemoteSource } from '@/core/data/sources'
import type {
  DataPackageManifest,
  DataSource,
  Diagnostic,
} from '@/core/data/types'

export interface RemoteSourceConfig {
  url: string
  name?: string
}

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

interface DataSourceState {
  /** 已配置的远程数据源（持久化） */
  remoteSources: RemoteSourceConfig[]
  /** 上次激活的远程源 url（持久化；启动时自动重连） */
  lastActive: string | null
  /** 当前生效的数据源（不持久化实例） */
  activeSource: DataSource | null
  manifest: DataPackageManifest | null
  status: LoadStatus
  error: string | null
  diagnostics: Diagnostic[]

  addRemote(url: string, name?: string): void
  removeRemote(url: string): void
  /** 连接远程源；失败时抛出错误（同时写入 `error`/`status`，两处都可感知） */
  activateRemote(url: string, name?: string): Promise<void>
  /** 激活任意数据源；成功返回 void，失败抛错——调用方据此给出操作反馈 */
  activate(source: DataSource): Promise<void>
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
      lastActive: null,
      activeSource: null,
      manifest: null,
      status: 'idle',
      error: null,
      diagnostics: [],

      addRemote(url, name) {
        const trimmed = url.trim().replace(/\/+$/, '')
        if (!trimmed) return
        set((s) => ({
          remoteSources: s.remoteSources.some((r) => r.url === trimmed)
            ? s.remoteSources
            : [...s.remoteSources, { url: trimmed, name }],
        }))
      },

      removeRemote(url) {
        set((s) => ({
          remoteSources: s.remoteSources.filter((r) => r.url !== url),
        }))
        if (get().activeSource?.id === `remote:${url.replace(/\/+$/, '')}`) {
          get().deactivate()
        }
      },

      async activateRemote(url, name) {
        get().addRemote(url, name)
        const norm = url.trim().replace(/\/+$/, '')
        try {
          await get().activate(createRemoteSource(url, name))
          set({ lastActive: norm }) // 仅成功时记住，失败不自动重试
        } catch (err) {
          set({ lastActive: null })
          throw err
        }
      },

      async activate(source) {
        set({
          status: 'loading',
          error: null,
          manifest: null,
          diagnostics: [],
          activeSource: source,
        })
        try {
          const manifest = await source.getManifest()
          set({ status: 'ready', manifest })
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          set({ status: 'error', error: message, activeSource: null })
          // 向上抛：设置页等调用方要能给出「连接失败」的反馈，而不是只留一行静态错误
          throw new Error(message, { cause: err })
        }
      },

      async reconnect() {
        const current = get().activeSource
        if (current === null) throw new Error('当前没有已连接的数据源')
        try {
          const manifest = await current.getManifest()
          set({ status: 'ready', manifest, error: null })
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          set({ status: 'error', error: message })
          throw new Error(message, { cause: err })
        }
      },

      deactivate() {
        set({
          activeSource: null,
          manifest: null,
          status: 'idle',
          error: null,
          diagnostics: [],
          lastActive: null,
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
      partialize: (s) => ({ remoteSources: s.remoteSources, lastActive: s.lastActive }),
    },
  ),
)
