// 本地数据包源：目录授权（File System Access API）与文件选择兜底（webkitdirectory）。
import { cacheGet, cachePut } from '@/core/data/cache'
import type { DataSource } from '@/core/data/data-source'

import { normalizePath, PackageSource } from './package-source'

/** 目录句柄持久化键；清空全部缓存时会一并移除。 */
const LOCAL_DIRECTORY_KEY = 'local-directory'
/** `lastActive` 里本地源的 id 前缀。 */
export const LOCAL_PREFIX = 'local:'

interface StoredDirectory {
  id: string
  name: string
  handle: FileSystemDirectoryHandle
}

interface PermissionDirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission?: (opts: { mode: 'read' }) => Promise<'granted' | 'denied' | 'prompt'>
}

// 目录句柄递归取文件（File System Access API）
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

function newLocalId(kind: string, name: string): string {
  const uuid =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : Math.random().toString(36).slice(2)
  return `local:${kind}:${name}:${uuid}`
}

function createDirectorySource(
  dir: FileSystemDirectoryHandle,
  id: string,
  name = dir.name,
): DataSource {
  return new PackageSource({
    id,
    name,
    kind: 'local',
    readJson: (path) => readJsonFromDirectory(dir, path),
  })
}

// 当前浏览器是否支持目录授权（设置页据此显示对应入口）
export function supportsDirectoryPicker(): boolean {
  return getDirectoryPicker() !== null
}

// 本地数据包：目录授权。返回 null 表示当前浏览器不支持
export async function pickLocalDirectory(): Promise<DataSource | null> {
  const picker = getDirectoryPicker()
  if (!picker) return null
  const dir = await picker({ mode: 'read' })
  const source = createDirectorySource(dir, newLocalId('dir', dir.name))
  // 授权句柄存 IndexedDB，刷新后才能在同一浏览器里恢复；写失败不影响本次连接
  await cachePut(LOCAL_DIRECTORY_KEY, {
    id: source.id,
    name: source.name,
    handle: dir,
  } satisfies StoredDirectory).catch(() => {})
  return source
}

// 恢复上次授权的本地目录；权限已失效时返回 null，交给用户重新选择
export async function restoreLocalDirectory(id?: string): Promise<DataSource | null> {
  let stored: StoredDirectory | undefined
  try {
    stored = await cacheGet<StoredDirectory>(LOCAL_DIRECTORY_KEY)
  } catch {
    return null
  }
  if (stored === undefined || stored === null || stored.handle === undefined) return null
  if (id !== undefined && stored.id !== id) return null
  const handle = stored.handle as PermissionDirectoryHandle
  if (typeof handle.queryPermission === 'function') {
    const state = await handle.queryPermission({ mode: 'read' }).catch(() => 'denied' as const)
    if (state !== 'granted') return null
  }
  return createDirectorySource(handle, stored.id, stored.name)
}

// 本地数据包：文件选择兜底（webkitdirectory），全平台可用
export function createFileMapSource(files: File[], name?: string): DataSource {
  const map = new Map<string, File>()
  for (const file of files) {
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    map.set(normalizePath(rel).replace(/^[^/]+\//, ''), file) // 去掉顶层目录前缀
  }
  const firstPath = (files[0] as File & { webkitRelativePath?: string } | undefined)?.webkitRelativePath
  const folderName = firstPath?.split('/').filter(Boolean)[0]
  const displayName = name ?? folderName ?? '本地导入'
  return new PackageSource({
    id: newLocalId('files', displayName),
    name: displayName,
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
