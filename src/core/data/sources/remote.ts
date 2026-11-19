// 远程数据包源：baseUrl 指向 manifest.json 所在目录。
import type { DataSource } from '@/core/data/data-source'

import { normalizePath, PackageSource } from './package-source'

// 拉取响应体并校验：HTML（404 页/SPA fallback）给出可读错误，而不是 JSON 解析报错
// `noStore` 用于「重新加载数据包」：此时必须穿透 Service Worker 的 nova-data
// StaleWhileRevalidate 与浏览器 HTTP 缓存，否则拿回的永远是上一次缓存的旧 manifest。
async function fetchBody(url: string, as: 'json' | 'text', noStore = false): Promise<string> {
  let res: Response
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      ...(noStore ? { cache: 'no-store' as const } : {}),
    })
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

async function fetchJson(url: string, noStore = false): Promise<unknown> {
  return JSON.parse(await fetchBody(url, 'json', noStore)) as unknown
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
  const urlOf = (path: string): string => `${root}/${normalizePath(path)}`
  return new PackageSource({
    id: id ?? `remote:${root}`,
    name: name ?? root,
    kind: 'remote',
    readJson: (path) => fetchJson(urlOf(path)),
    readText: (path) => fetchText(urlOf(path)),
    // 重读 manifest 时绕过 SW 与 HTTP 缓存，否则「重新加载」只会拿回旧版本
    readManifestFresh: async () => {
      // 顺手清掉 SW 里这份 manifest 的旧条目：即使这次穿透拿到新值，
      // 后续普通请求仍会先命中旧缓存，直到 SWR 后台更新完成
      try {
        const cache = await caches.open('nova-data')
        await cache.delete(urlOf('manifest.json'))
      } catch {
// 无 Cache Storage（非安全上下文 / 隐私模式）时无需清理
      }
      return fetchJson(urlOf('manifest.json'), true)
    },
  })
}
