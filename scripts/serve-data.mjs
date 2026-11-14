// 本地数据包静态服务器（node 内置模块，零依赖）：
//   npm run serve:data -- [--root <数据包目录>] [--port <端口>]
// 默认服务仓库同级的 ../story-data，端口 4174，带 CORS 头供 5173 的 dev 页面跨域访问。
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
}

// 根目录用绝对路径做前缀比对，`startsWith(ROOT + sep)` 才安全（ROOT 本身是目录前缀）
const DEFAULT_ROOT = fileURLToPath(new URL('../../story-data', import.meta.url))
const ROOT = resolve(opt('root', DEFAULT_ROOT))
const PORT = Number(opt('port', process.env.PORT ?? 4174))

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
  const file = join(ROOT, path === '/' || path === '\\' ? 'manifest.json' : path)
  if (!file.startsWith(ROOT + sep) || !existsSync(file) || !statSync(file).isFile()) {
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
