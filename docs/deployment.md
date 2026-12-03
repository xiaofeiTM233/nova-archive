# 部署说明（Phase 4）

> 文档索引见 [`README.md`](./README.md)；常用命令见 [`overview.md`](./overview.md) §5；
> 当前进度状态见 [`progress.md`](./progress.md) §5（交付方式已确认为本地使用，公网部署为按需 P3）。

应用为**纯静态 SPA + PWA**，可部署到任意静态托管；游戏数据不进仓库，由用户自备数据包（远程 URL 或本地导入）。

## 构建产物

```bash
npm run build        # tsc --strict + vite build → dist/
```

`dist/` 即完整可部署产物：应用壳 + Service Worker（预缓存应用壳，运行时按需缓存数据包 JSON）。

## 托管平台

### Cloudflare Pages

1. 新建 Pages 项目，连接 Git 仓库（或直接上传 `dist/`）。
2. 构建命令 `npm run build`，输出目录 `dist`。
3. 无需额外配置；单页路由由 `index.html` fallback 覆盖（CF Pages 默认 SPA fallback 生效；若 404，添加 `_redirects`：`/* /index.html 200`）。

### Vercel

1. 导入仓库，Framework 选 Vite（构建命令与输出目录自动识别）。
2. SPA 路由 fallback 自动生效（`vercel.json` 无需额外配置）。

### GitHub Pages

1. `vite.config.ts` 若部署在子路径（`https://<user>.github.io/<repo>/`），需设置 `base: '/<repo>/'`。
2. Actions 或本地 `npm run build` 后将 `dist/` 推到 `gh-pages` 分支。
3. 复制 `dist/index.html` 为 `dist/404.html` 以覆盖 SPA 刷新路由。

## 数据包托管

数据包与站点**同源**部署最优（无 CORS 问题）：把数据包项目 `npm run build:data` 的输出目录（含 `manifest.json`）随静态站点发布，设置页远程源填其 URL。

第三方托管（OSS / 对象存储）时需开启 CORS：

```
Access-Control-Allow-Origin: *
```

本地联调用内置服务器（CORS 已开，端口 4174）。服务器在**数据包项目**里，本仓库不含数据也不含构建脚本：

```bash
cd ../nova-archive-data
npm run serve:data
# 设置 → 数据源 → http://localhost:4174
```

> 注意：端口已从早期文档写的 4173 改为 **4174**（`nova-archive-data/scripts/serve-data.ts` 实值，内置演示源同此）。

## PWA 离线行为

- 应用壳（HTML/JS/CSS/SVG）由 Workbox 预缓存，`autoUpdate` 自动更新；
- 数据包 JSON 走 `nova-data` 运行时缓存（StaleWhileRevalidate，30 天 / 128 条上限）——**已浏览过的篇目断网可读**；配合 IndexedDB 的数据缓存（`nova-archive` 库），二次访问全部本地命中；
- **游戏素材 PNG 走 `nova-assets` 运行时缓存（CacheFirst，365 天 / 512 条上限）**。`api.ennead.cc` 源站未配置缓存头，浏览器每次访问都会重新下载线路图底图、节点卡、头像、表情贴纸；此处由客户端自行缓存，命中后不再发起网络请求。因素材体积较大，`maximumFileSizeToCacheInBytes` 放宽到 6 MB；
- 验证方式：部署后浏览若干篇目 → DevTools Network Offline → 刷新仍可进入并阅读已缓存内容；线路图页二次进入时，`db_stage_story_*.png` 应显示 `(disk cache)` 或 `(ServiceWorker)`，且无新的网络请求。

## 发布前检查

```bash
npm run lint    # ESLint 零错误
npm run build   # tsc --strict + vite build 零错误
```
