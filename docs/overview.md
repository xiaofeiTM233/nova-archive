# 项目总览（nova-archive）

> 本文只讲「项目是什么 / 怎么跑 / 代码怎么摆」。数据包格式看 [`data-model.md`](./data-model.md)，
> 视觉看 [`ui-spec.md`](./ui-spec.md)，做到哪一步看 [`progress.md`](./progress.md)。

## 1. 定位

《星塔旅人》（Stella Sora）粉丝工具，两件事：

1. **剧情档案阅读器** —— 主线/角色/活动等 9 大类剧情，打字机台词、选项分支、播放回放、全文检索
2. **心链短信模拟器** —— 高度还原游戏内手机短信界面（会话列表、气泡、正在输入、话题切换）

外加**主线选章 + 章节线路图**（时间轴 + 分叉/汇合连线）。

**两条不可动的底线：**

- **软件不内置任何游戏数据** —— 剧情文本、角色名、联系人全部来自用户自备的外置数据包（远程 URL 或本地文件夹）。仓库不含任何游戏资产/文本。
- **视觉还原优先，不近似自创** —— 令牌与组件必须能对应到游戏截图；没有依据时用占位/降级，不"随手画一个"。

版权归游戏原权利方所有，仅供学习研究。

## 2. 技术栈

| 层 | 选型 |
|---|---|
| 框架 | React 19 + Vite（`@` 别名指向 `src/`） |
| 语言 | TypeScript strict（`tsc -b` 零错误是发布门槛） |
| 样式 | Tailwind CSS v4 CSS-first（`@theme` 定义语义令牌）+ shadcn/ui 无样式行为 |
| 状态 | Zustand（数据源 / 播放器 / 偏好 / 素材） |
| 数据 | TanStack Query + zod 校验 + idb（IndexedDB） |
| 路由 | react-router-dom |
| PWA | vite-plugin-pwa（`autoUpdate`，应用壳预缓存 + 数据包 `nova-data` SWR + 游戏素材 `nova-assets` CacheFirst） |

产物是**纯静态 SPA + PWA**，任意静态托管可部署（见 [`deployment.md`](./deployment.md)）。

## 3. 六层架构

```
┌───────────────────────────────────────────────────────────┐
│ UI 层 features/*（阅读器 / 心链 / 档案库 / 主线 / 线路图 / 检索）│
├───────────────────────────────────────────────────────────┤
│ 查询层 core/queries（共享查询 hooks，绑定数据源与 React Query）│
├───────────────────────────────────────────────────────────┤
│ 状态层 core/store（Zustand：数据源 / 阅读器 / 素材）        │
├───────────────────────────────────────────────────────────┤
│ 派生层 core/passes（命令 IR → Beat[]，运行期派生）            │
├───────────────────────────────────────────────────────────┤
│ 引擎层 core/player（解释器状态机：step / pick / seek）       │
├───────────────────────────────────────────────────────────┤
│ 数据层 core/data（zod schema + DataSource 远程/本地 + 缓存） │
├───────────────────────────────────────────────────────────┤
│ 平台层（IndexedDB / File System Access API / PWA Worker）   │
└───────────────────────────────────────────────────────────┘
```

**关键原则**

- 数据层与 UI 层严格分离，`features/*` 只消费强类型模型。
- **解析在构建期完成**：数据包生产侧把 `Lua → 命令 IR` 解析好再交付，运行时只做 `IR → Beat[]` 派生。
  本仓库不含 Lua 解析器（`core/parse` 只剩 `markup` / `text-rules` 两个文本清洗模块），解析链在
  [nova-archive-data](../../nova-archive-data)（见 [`parser.md`](../../nova-archive-data/docs/parser.md)）。
- **引擎与渲染解耦**：解释器产出事件，阅读器与短信视图各自订阅、各换皮。
- **一切内容由数据包驱动**：目录、分类、角色名、联系人、文案均来自数据包，软件不写死游戏内容。
- **软硬解耦 + 无状态**：manifest 只描述「包长什么样」，不绑定游戏版本（正式版 / CBT2 只是另一个包）。

## 4. 目录结构

```
nova-archive/
├─ src/
│  ├─ app/                  # 应用壳：路由 / Provider / 布局 / 启动重连
│  ├─ features/             # UI 层页面（home collections reader heartlink mainline
│  │                        #  topo search mapping settings style）
│  ├─ core/
│  │  ├─ data/              # types(数据包契约) + schema(zod) + cache + sources/(远程/本地/内置源)
│  │  ├─ queries/           # 跨页面共享的数据查询 hooks（React Query 绑定数据源）
│  │  ├─ parse/             # markup(标记占位) / text-rules(转义解码)——仅文本清洗，无 Lua 解析
│  │  ├─ passes/            # beats(帧栈) / forks(四套选项方言) / fold-animations
│  │  ├─ player/            # 解释器 + 共享播放会话（阅读器与心链共用）
│  │  ├─ store/             # Zustand stores
│  │  ├─ assets/            # ennead 素材源：catalog 清单 + URL 拼接 + resolver
│  │  ├─ ui/primitives/     # 游戏语义原语（PhoneFrame/ChatBubble/TopoNode/…）
│  │  └─ ui/hooks/          # 与原语配套的 React hooks
│  ├─ components/ui/        # shadcn/ui（深度覆写样式）
│  └─ lib/
├─ scripts/
│  ├─ verify-groups.ts      # 分组逻辑对真实数据包的回归自检
│  ├─ verify-search.ts      # 检索分组与筛选的回归自检
│  └─ verify-search-time.ts # 结果行时间（场景/旁白时间标记）的回归自检
├─ docs/                    # 文档（入口 README.md）
└─ public/                  # PWA 图标等（游戏素材一律不入库）
```

数据包物理结构与 TS 类型见 [`data-model.md`](./data-model.md) §3、§4。

## 5. 常用命令

```bash
npm install
npm run dev                 # 开发（5173）
npm run build               # tsc -b + vite build → dist/
npm run lint                # ESLint
npm test                    # 单元测试（vitest）
npm run preview             # 预览构建产物

# 数据包自检（对真实数据包回归，需 NOVA_DATA 或 ../story-data）
npm run verify:groups
npm run verify:search
npm run verify:search-time
```

数据包生产在独立项目 [nova-archive-data](../../nova-archive-data)：

```bash
cd ../nova-archive-data
npm install
npm run pipeline        # 解包 → 反编译 → 出包 → 验收
npm run serve:data      # 本地静态服务 http://localhost:4174（CORS 已开）
```

本地联调：数据项目起 `serve:data` → 设置页「远程数据源」填 `http://localhost:4174`；
或「本地数据包」用 File System Access API 选目录（句柄持久化，刷新后自动恢复；不支持时用兼容模式）。内置演示源即为此地址。

## 6. 素材政策

- 游戏素材**不入仓库**，运行时统一从 ennead 素材 API 拉取（`src/core/assets/cdn.ts`）。
- 存在性校验靠 `src/core/assets/catalog.ts` 静态清单（API 无列表端点，清单需手动更新）。
- 取不到素材时一律回退（渐变占位 / 不渲染），不留透明窟窿。
- 细节与当前结论见 [`ui-spec.md`](./ui-spec.md) §10。
