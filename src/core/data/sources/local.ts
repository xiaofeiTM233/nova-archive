// 本地数据包源：目录授权（File System Access API）与文件选择兜底（webkitdirectory）。
import type { DataSource } from '@/core/data/data-source'

import { normalizePath, PackageSource } from './package-source'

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

// 当前浏览器是否支持目录授权（设置页据此显示对应入口）
export function supportsDirectoryPicker(): boolean {
  return getDirectoryPicker() !== null
}

// 本地数据包：目录授权。返回 null 表示当前浏览器不支持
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

// 本地数据包：文件选择兜底（webkitdirectory），全平台可用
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
