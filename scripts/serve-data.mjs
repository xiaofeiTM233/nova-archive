/**
 * 本地数据包静态服务器（node 内置模块，零依赖）：
 *   npm run serve:data  →  http://localhost:4174
 * 服务 ../story-data 目录，带 CORS 头（dev 页面 5173 跨域访问）。
 */
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../story-data', import.meta.url))
const PORT = Number(process.env.PORT ?? 4174)

const MIME = {
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

createServer((req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'))
  let file = join(ROOT, path === '/' || path === '\\' ? 'manifest.json' : path)
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    // 明确 404（不返回 HTML，让前端能区分「服务器在但文件没有」）
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: 'not found', path }))
    return
  }
  res.writeHead(200, {
    'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'access-control-allow-origin': '*',
    'cache-control': 'no-cache',
  })
  createReadStream(file).pipe(res)
}).listen(PORT, () => {
  console.log(`story-data 服务: http://localhost:${String(PORT)}  (根目录 ${ROOT})`)
})
