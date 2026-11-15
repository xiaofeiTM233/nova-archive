// 远程数据包源：baseUrl 指向 manifest.json 所在目录。
import type { DataSource } from '@/core/data/data-source'

import { normalizePath, PackageSource } from './package-source'

// 拉取响应体并校验：HTML（404 页/SPA fallback）给出可读错误，而不是 JSON 解析报错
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

// 远程数据包：baseUrl 指向 manifest.json 所在目录。
// `id` 可覆盖默认的 `remote:<url>`——内置数据源要用出厂 id 注册，
// 这样列表判等与顶栏状态才认得出「同一行」。**必须在这里传入**：
// `PackageSource` 是 class 实例，事后展开复制会丢掉原型上的方法。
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
