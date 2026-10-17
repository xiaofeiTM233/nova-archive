# 接入素材库（MakoStar/ss-assets）方案

> **归档留档**（原 `.trae/documents/asset-library-integration.md`）。
> **已被取代**：素材源后由 `2a8da3d8 refactor: 素材源整体迁移至 api.ennead.cc` 切换，
> ss-assets 索引/镜像机制已移除，现统一走 ennead CDN + `src/core/assets/catalog.ts` 静态清单（见 [`ui-spec.md`](../ui-spec.md) §10）。
> 头像路径 avghead 与 speakers key 一致的映射结论仍有效。

## Context

项目当前所有头像/图片位都是 CSS 渐变占位（心链联系人、聊天气泡、ChatHeader），线路图卡片的 `n.image` 字段有渲染逻辑但数据包从未提供图片。用户要求参考 [ss-assets-browser](https://github.com/xiaofeiTM233/ss-assets-browser) 接入素材库，**在现有页面补上真实素材**，并在设置中可切换素材源（已确认=CDN 镜像切换，不新增浏览页）。

已验证的关键映射：
- 素材仓库 `MakoStar/ss-assets`，路径 `export/assets/assetbundles/icon/<分类>/<文件>.webp`
- `icon/avghead/avg1_103/avg1_103_002.webp`（角色头像）——目录名与 `speakers.json` key、`contacts.json` speakerIds **完全一致**；主角 `avg3_100` 也存在
- 参考站索引结构：`{ generatedAt, repo, branch, commit{sha,date,message,version}, groups:[{type,category,files:[{n,s}]}] }`
- 参考站 CDN 拼接：`https://cdn.jsdelivr.net/gh/MakoStar/ss-assets@main/` + 相对路径（逐段 encodeURIComponent）

## 模块 A：素材基建

1. **新增 `scripts/fetch-asset-index.mjs`**：复刻参考站 fetch-index.mjs——GitHub API 拉 `MakoStar/ss-assets` 文件树 + 最新提交，生成 `public/data/assets.json`（支持 `--force`，失败回退现有文件，可选 `GITHUB_TOKEN`）。`package.json` 加 `"update:assets"` script；`.gitignore` 加 `public/data/assets.json`。
2. **新增 `src/core/assets/`**：
   - `types.ts`：AssetIndex / AssetGroup / AssetFile（对齐参考站 types.ts）
   - `cdn.ts`：`CDN_SOURCES` 5 镜像（jsDelivr / Fastly jsDelivr / CF jsDelivr / JSDMirror / JSDMirror CN）+ `fileUrl()`
   - `useAssets.ts`：react-query 加载 `/data/assets.json`（staleTime Infinity）；`resolveAvgHeadUrl(speakerId, cdnBase)`——在 avghead 分组中找 `<speakerId>/` 前缀文件，优先 `{id}_002.webp`，回退 `{id}_BB_001.webp`，再回退该目录首个文件；找不到返回 null（UI 回退渐变）
3. **新增 `src/core/store/assetStore.ts`**：zustand persist（key `nova-archive:assets`，partialize 只存 cdnId，默认 jsdelivr）
4. **`SettingsPage.tsx` 新增「素材源」面板**：CDN 镜像 ToggleGroup 胶囊切换（沿用设置页现有 ToggleGroup 样式）+ 索引信息（素材版本号 / 更新时间 / 素材总数）+ 索引缺失时提示运行 `npm run update:assets`

## 模块 B：心链页补素材

5. **`chat-bubble.tsx`**：新增 `avatarUrl?: string`，有值渲染 `<img>` 圆形头像（沿用 size-9 rounded-pill border-2 shadow-game），无值回退现有渐变
6. **`contact-row.tsx`**：同上新增 `avatarUrl`（size-10 位）
7. **`HeartlinkPage.tsx` 接线**：
   - 会话列表 ContactRow：`contact.speakerIds[0]` → 头像
   - ChatHeader：同上
   - ChatFlow 气泡：recv 侧群聊按消息发送者 speakerId 取头像、单聊取联系人头像；send 侧取玩家头像（`speakersQ.data.player.speakerIds` → avg3_100）
   - 头像加载失败（onError）回退渐变

## 模块 C（可选）：线路图卡片图片 —— 涉及线路图代码，单独批准

8. **`build-data-package.ts`**：先用现有 `parseTableBytes` dump `storychapter.bytes` 字段确认是否有图片资产字段；有则为 topo 节点填 `image`（相对路径，如 `icon/mapepisode/...`），重建数据包；无则本模块不做、不加无据映射
9. **`LineCanvas.tsx:210`**：`src={n.image}` 改为经素材 CDN resolve（`useAssets`），保持现有无 image 时不渲染 img 的行为

## 验证

- `npm run update:assets` 生成索引（断网时回退旧文件不报错）
- `npm run dev` + 浏览器：心链页三处头像显示真实角色图；设置中切镜像后头像 URL 前缀变化且仍可加载；命中不到素材时回退渐变；PWA 构建产物含 public/data/assets.json

## 提交

按模块顺序提交：A 素材基建 → B 心链接线 → C 线路图（若批准且字段确认）。
