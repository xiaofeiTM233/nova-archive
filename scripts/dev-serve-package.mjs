/**
 * 开发辅助：把一个数据包目录以静态方式 + CORS 头暴露出来，
 * 供本地开发时在「设置 - 远程数据源」里连接。
 *   npm run serve:data -- <数据包目录> [端口=4173]
 */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const root = resolve(process.argv[2] ?? '.')
const port = Number(process.argv[3] ?? 4173)

const MIME = {
  '.json': 'application/json; charset=utf-8',
  '.lua': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const file = resolve(root, ...rel.split('/'))
    if (!file.startsWith(root + sep)) {
      res.writeHead(403)
      res.end('forbidden')
      return
    }
    const data = await readFile(file)
    res.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'access-control-allow-origin': '*',
      'cache-control': 'no-cache',
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('not found')
  }
}).listen(port, () => {
  console.log('[serve:data] ' + root + ' -> http://localhost:' + port)
})
