# 《星塔旅人》粉丝工具 · 开发计划（Plan v2）

> 项目代号：`nova-archive`
> 状态：待确认 —— 确认后进入 Phase 0
> 关联文档：[`docs/data-model.md`](./data-model.md)（数据模型与数据包规范，**本计划的核心产出**）
> v2 变更：依据原始 Lua 数据勘察 + `stellasora-archive` / `heartlibrary` 参考项目分析，重写数据模型与功能覆盖范围。

---

## 0. 需求确认（我的理解）

1. **只做前端软件，数据完全外置**，不内置任何游戏文本/角色/图片/音频。
2. **Format 由我定**：现有 `{cmd,param}` JSON 是上一个 AI 的产物，非最终格式；**原始 Lua 才是真源**，我据其设计数据模型；你后续按此模型构建剧情数据库。
3. 核心功能：**剧情档案阅读器**（含分支可视化与回放）+ **Heartlink 短信模拟器**（高度还原手机界面）。
4. **视觉还原优先**，素材由你提供，我不擅自画图。
5. 技术栈 React + Vite + TS、Tailwind + shadcn/ui、Zustand、TanStack Query（按需）、React Flow（按需）、PWA、纯静态 serverless 部署。
6. 当前仅简中，预留多语言。

---

## 1. 本次勘察发现（v2 的事实依据）

### 1.1 原始数据（详见 `data-model.md` §2、§6）
- **AVG 指令 schema 完整存在**：`tmp_avgcmddefine.lua` 定义 **57 条指令**（`name`/`category`/`allow`/逐参数 `类型+输入类型+选项集+中文标签`），配 `tmp_paramoption.lua` 枚举集。**这意味着参数语义无需猜测**——软件可精确理解每条命令每个位置的含义。
- **说话人注册表** `avgcharacter.json`（584 条）：`id/name/name_bg_color/reuse/surfix`，是剧本 `avg1_*`、`avg3_*` 显示名的权威来源（非普通语言表）。
- **剧本无损**：`arcx_out/lua_full/game/ui/avg/_cn/config/*.lua`（596 篇）↔ 现有 JSON 的 `{cmd,param}` 逐字段对应，命令流本身无丢失，**丢的是参数语义**。
- **文本表 170 个**（`data/language/zh_cn`，扁平键 `表名.行.列`）；另有 3 个**未纳入**的关键 JSON：`bubbledata.json`(2.7MB 气泡台词+时长)、`voreslen.json`(语音名→时长)、`bubbleoffset.json`。
- **未提取**：369 个 protobuf 数值表（`data/bin/*.bytes`）、剧情桥接表 `story.bytes` 等、`chat.bytes`、以及全部资源二进制（在游戏安装目录，不在工作区）。

### 1.2 参考项目
- **stellasora-archive**：9 大类 **623 篇**（主线194/角色120/活动105/秘闻24/故事集53/NPC羁绊8/序章2/战斗气泡6/委托111）；编译管线 `lua→命令IR→语义passes→PageDoc→多端渲染`；DAG 拓扑布局纯函数；`_diagnostics.json` 异常登记；离线检索索引内嵌。→ 我们**覆盖同样 9 大类（由数据包声明，不写死）**，并额外做交互式阅读器/分支回放/短信/图鉴。
- **heartlibrary**：数据按角色组织 `data/{charId}_{name}/chat_XX.json`，索引含 `signature`(个性签名) 与 `landmark`(地标)；聊天只用 5 条指令；`SetPhoneMsg.type` = 0对方文本/1本人文本/2系统/3对方表情/4本人表情；占位符 `==PLAYER_NAME==`；玩家 id `avg3_100`。→ Heartlink 模型与之一致，但**参数键名统一为 `param`**，签名/地标并入角色档案。

---

## 2. 整体架构与目录结构

### 2.1 分层

```
┌───────────────────────────────────────────────────────────┐
│ UI 层 features/*（阅读器 / 短信 / 档案库 / 分支图 / 图鉴）    │
├───────────────────────────────────────────────────────────┤
│ 状态层 core/store（Zustand：数据源 / 播放器 / 进度 / 设置）  │
├───────────────────────────────────────────────────────────┤
│ 派生层 core/derive（命令流 + 指令字典 + 角色表 → DerivedLine / ChoiceGroup / BranchGraph）│
├───────────────────────────────────────────────────────────┤
│ 引擎层 core/player（解释器状态机：step/jump/choice/seek）    │
├───────────────────────────────────────────────────────────┤
│ 数据层 core/data（Schema(zod) + DataSource(远程/本地) + 缓存）│
├───────────────────────────────────────────────────────────┤
│ 平台层（IndexedDB / File System Access API / PWA Worker）   │
└───────────────────────────────────────────────────────────┘
```

**关键原则**
- 数据层/UI 层严格分离；`features/*` 只消费强类型模型。
- **派生层是核心抽象**：命令流 → `DerivedLine[]`（阅读器）、`ChoiceGroup`（选项）、`BranchGraph`（拓扑）、检索条目，一套输入多端复用（对应 archive 的 IR 思想）。
- 引擎与渲染解耦：解释器产出渲染事件，阅读器与短信视图各自订阅、各换皮。
- **一切内容由数据包驱动**：目录、分类、指令字典、角色名、文案均来自数据包。

### 2.2 目录结构

```
nova-archive/
├─ public/icons/                    # PWA 图标（用户提供）
├─ src/
│  ├─ app/                          # 应用壳：路由、Provider、布局
│  ├─ features/
│  │  ├─ library/                   # 档案库：9 大类目录树、篇目详情
│  │  ├─ reader/                    # 剧情阅读器（台词/标题卡/场景卡/自动播放/回顾）
│  │  ├─ heartlink/                 # 短信模拟器（手机外框/会话/气泡/选项）
│  │  ├─ branch-graph/              # 分支拓扑（React Flow，懒加载）
│  │  ├─ catalog/                   # 图鉴：角色档案 / 秘纹 / 词典 / CG…
│  │  ├─ search/                    # 全文检索
│  │  └─ settings/                  # 数据源管理 / 偏好 / 诊断报告
│  ├─ core/
│  │  ├─ data/
│  │  │  ├─ schema/                 # zod schema + TS 类型（对齐 data-model.md）
│  │  │  ├─ sources/                # remote-source / local-source / zip-source
│  │  │  ├─ cache.ts                # IndexedDB 持久化（离线）
│  │  │  └─ diagnostics.ts          # 导入诊断收集
│  │  ├─ derive/
│  │  │  ├─ richtext.ts             # ==RT==/==W==/<size> 解析
│  │  │  ├─ lines.ts                # 命令流 → DerivedLine[]
│  │  │  ├─ choices.ts              # 4 套选项统一 + 分支落点分析
│  │  │  └─ branch-graph.ts         # 命令流 → BranchGraph DAG
│  │  ├─ player/                    # 解释器状态机 + 渲染事件
│  │  ├─ store/                     # Zustand stores
│  │  └─ ui/                        # 设计令牌 theme.css + 游戏语义组件 primitives/
│  ├─ components/ui/                # shadcn/ui（深度改造）
│  └─ lib/                          # utils / cn / i18n(zh-CN)
├─ scripts/                         # （可选）数据包构建小工具（见 data-model.md §5）
└─ docs/
   ├─ plan.md                       # 本文档
   ├─ data-model.md                 # ★ 数据模型与数据包规范
   ├─ ui-spec.md                    # 视觉规格表（截图取样后逐步填写）
   └─ deployment.md                 # 部署说明（Phase 4）
```

---

## 3. 核心数据模型（摘要，详见 `docs/data-model.md`）

> 完整 TS 类型见 `docs/data-model.md` §4。以下为核心结论。

- **数据包入口** `manifest.json`：`schemaVersion` + 能力声明 `capabilities` + `paths` 清单。软件只认这个契约，其余按需懒加载。
- **内容目录** `catalog/collections.json`：`Collection[9 大类] → ContentGroup[]（章节/好感/活动期/结算类型）→ StoryRef[]`（轻量引用）。
- **剧本** `stories/{id}.json`：`{id,title,summary,category,entry,commands:[{cmd,param}]}` **无损**；`meta` 附出场角色/场景卡/跨篇跳转等索引。
- **指令字典** `schema/commands.json` + `schema/option-sets.json`：由 `AvgCmdDefine` 转出，让参数按「位置→类型/标签/选项集」被精确解读。
- **派生层**（运行时）：`RichText`、`DerivedLine`（intro/sceneHeading/talk/bubble/phoneMsg/choice…）、`ChoiceGroup`（normal/major/personality/phone 四套统一）、`BranchGraph`（DAG + 跨篇边）。
- **角色** `characters/characters.json`：`speakers`（584 条注册表）+ `Character`（身份/皮肤/立绘/好感/档案/CG/短信档案）。
- **Heartlink** `heartlink/index.json` + `heartlink/{charId}/chat_{seq}.json`：5 指令命令流，`param` 统一键名，`type` 六态消息。
- **图鉴** `catalogs/{type}.json`：通用 `CatalogEntity{type,id,title,subtitle,body,tags,relations,meta}`，覆盖 CG/秘纹唱片/词典/成就/怪物/物品/命运卡/约会/好感等级。
- **文本与资源**：`text/{locale}/*.json` 扁平键值；`assets/asset-map.json` 资源 id→URL（可插拔、可缺失）。
- **诊断**：`Diagnostic[]`（未知指令、缺参数等），导入时向用户透明呈现。

**设计取舍**：剧情命令流**无损存储**，语义在**运行时派生**（不烘进数据）；参数**按序号取值并容忍尾部多余槽位**（实测存在预留位）。

---

## 4. UI 风格还原策略

### 4.1 依赖你提供的素材
| 素材 | 用途 | 优先级 |
|---|---|---|
| 游戏原始 UI 截图：主菜单、剧情播放界面（含选项）、章节选单、**手机 Heartlink 界面**（会话列表/聊天页/选项/表情） | 视觉规格取样 | **P0** |
| 游戏字体文件（或字体名） | 正文/标题 | P0 |
| 背景 / 立绘 / 头像 / BGM / 表情图 / 手机 UI 边框 | 演出与还原 | P1 |
| 图标（关闭/设置/播放控制等） | UI 控件 | P1 |

> 素材到位前：数据层与骨架先行，视觉用**占位令牌 + 灰度样式**，绝不"近似自创"。

### 4.2 主题与组件策略
- Tailwind v4 **CSS-first**：`@theme` 定义语义令牌（色板/字号阶梯/圆角/阴影/动效曲线），值待截图取样确定。
- 建立 `docs/ui-spec.md`：每张截图 → 取样参数（取色/间距/字号/圆角/动效）→ 入库 → 实现，**还原有据可查**。
- 游戏语义组件置于 `core/ui/primitives`：`GameDialog`（台词框+名牌+打字机）、`ChoiceList`（普通/大选项/性格）、`TitleCard`、`SceneCard`、`PhoneFrame`/`ChatBubble`/`ChatList`、`GameButton`/`GamePanel`。shadcn/ui 仅提供无样式行为（弹层/滚动/焦点），样式全部覆写。

### 4.3 Heartlink 还原要点
- 固定手机容器（如 375×812，桌面展示手机外框），内部 100% 还原：会话列表、聊天气泡（左/右、颜色、圆角）、时间戳、"正在输入…"、表情消息、系统消息、选项消息。
- 逐条自动播放（可调速）+ 点击快进 + 回放；`SetPhoneMsgChoice*` 呈游戏内样式选项按钮。
- 角色档案卡展示 `signature` 与 `landmark`。

### 4.4 剧情阅读器还原要点
- 舞台：背景层（`SetBg`/`CtrlBg` 资源或氛围渐变降级）→ 立绘层（有素材时）→ 台词框层。
- `SetIntro` 标题卡、`SetSceneHeading` 场景卡做游戏样式全屏过场；`SetTalk` 12 种 `TalkType`（角色说/主角说想/底部字幕/单人左右/双人左右/居中字幕/CG对话/全屏字幕/L2D对话）分别布局。
- 特效：`SetTalkShake` 震屏、`SetHeartBeat` 心跳、`SetFilm` 电影模式、`SetTrans` 转场。

---

## 5. 功能模块与阶段

### Phase 0 · 基础设施
依赖：Tailwind v4、shadcn/ui、Zustand、TanStack Query、React Router、zod、idb、vite-plugin-pwa。
- 路由骨架 + 应用壳（首页 / 档案库 / 阅读器 / Heartlink / 图鉴 / 搜索 / 设置）
- 数据层骨架：`manifest` 契约 + zod 校验 + `DataSource`（远程/本地）+ IndexedDB 缓存
- 主题令牌体系 + 首批游戏语义组件（依截图）
- `docs/data-model.md` 定稿 + `scripts/` 数据包构建工具雏形（供你生成数据库）
- PWA 基座
**交付物**：可运行空壳 + 数据包规范 v2 定稿 + 数据构建脚本雏形

### Phase 1 · 剧情阅读器 MVP（核心）
- 派生层：`RichText` 解析、`DerivedLine` 生成、`ChoiceGroup` 统一（4 套选项）、分支落点分析
- 播放引擎：step / 选择→jump / 回放 / seek 至任意句
- 档案库：9 大类目录树 + 篇目详情（分组按数据包声明）
- 阅读器 UI：标题卡、场景卡、台词框（打字机、名牌、`==RT==` 换行、`TalkType` 布局）、选项交互、自动播放/快进/回顾
- 数据源管理：远程 URL + 本地文件夹（File System Access API，降级 zip/多文件）
- 阅读进度持久化
**交付物**：导入数据包后可完整阅读含分支的主线篇章，并回放不同选择

### Phase 2 · Heartlink 短信模拟器
- `SetPhoneMsg*` 五指令接入引擎；按 `SetGroupId` 聚合话题
- 手机容器 UI + 会话列表 + 聊天流（逐条播放/调速/回放）+ 表情/系统消息
- 短信内选项交互；角色档案卡（签名/地标）
- "含短信剧情的角色"入口目录
**交付物**：任意角色短信剧情完整可播，选项可回放

### Phase 3 · 分支拓扑 + 检索
- `branch-graph`：命令流 → DAG（含 `JUMP_AVG_ID` 跨篇边、`SetChoiceRollover` 跳出、`IfTrue/EndIf` 条件）
- React Flow 拓扑页（懒加载）：节点点击回放；已选路径高亮；移动端降级为线性分支列表
- 全文检索：本地建索引（Web Worker + IndexedDB），句级命中可跳转
**交付物**：任一篇分支图 + 全文搜索可用

### Phase 4 · 图鉴/档案 + 打磨交付
- 图鉴模块：角色档案、秘纹唱片（散文）、词典、CG、成就/怪物（通用 `CatalogEntity` 渲染）
- PWA 离线完善；设置页（播放速度/字号/主题微调/多数据源切换）
- 无素材时优雅降级终检
- 部署：纯静态（Cloudflare Pages / Vercel / GitHub Pages）；`tsc --strict` + ESLint 零错误
**交付物**：可部署正式版 v0.1 + 部署文档

---

## 6. 潜在风险与应对

| # | 风险 | 应对 |
|---|---|---|
| 1 | **指令语义**：57 条指令中部分低频项（`SetPPGlobal`、`GetEvidence`、`CheckBE*`）语义未完全验证 | 指令字典三档标注（已验证/推测/未知）；未知/未实现指令安全跳过 + 诊断日志；参照反编译源码与你提供的游戏行为 |
| 2 | **参数多余槽位**（实测 `SetBubble` 定义 5 参实存 8 值） | 按序号取值 + 容忍尾部扩展；不严格等长校验 |
| 3 | **素材依赖人**（截图/字体/资源） | 数据层先行，视觉分批合入；素材前用占位令牌，不近似自创 |
| 4 | **File System Access API 兼容性** | 三级降级：目录授权 → zip → 多文件；远程 URL 全平台可用 |
| 5 | **远程数据源 CORS** | 文档指导托管方式（Pages/支持 CORS 的 OSS）；提供数据包构建 CLI |
| 6 | **大数据量性能**（596/623 篇） | 目录只载 `collections`，篇目按需懒取；索引建在 Web Worker；IndexedDB 二次秒开 |
| 7 | **React Flow 体积/移动端** | 路由级懒加载；移动端简化视图 |
| 8 | **schema 演进**（CBT2/多语言/新字段） | `schemaVersion` 版本化 + zod 迁移管道；宽松解析 + 诊断 |
| 9 | **版权合规** | 仓库不含游戏资产/文本；明确免责；数据包规范提示用户自负 |
| 10 | **数值类表未提取**（369 protobuf） | 本工具定位剧情阅读，P2 暂不纳入；如需要另接 `DataBinConvert` |

---

## 7. 需要你提供 / 确认

**P0（阻塞 Phase 0 视觉）**
1. 游戏原始 UI 截图：主菜单、剧情播放界面（含选项）、章节选单、**手机 Heartlink 界面**
2. 游戏字体（文件或字体名）

**待确认的关键决策（见 `data-model.md` §7）**
1. 数据包是否随包附带**指令 schema 字典**？（推荐是；否则软件需内置一份，属"游戏内容内置"例外，需你拍板）
2. Heartlink 数据来源：**从 `pm*` 剧情自动抽取** 还是单独维护？
3. 图鉴类（秘纹/词典/CG/成就/怪物）是否纳入 v1？
4. 数值类 protobuf 表是否需要？（倾向暂不纳入）
5. 是否支持 CBT2 旧版（114 篇）与正式版并存？

---

## 8. 验收标准

- 每阶段：`npm run build`（含 `tsc --strict`）+ `npm run lint` 零错误；每功能模块独立 commit（中文）
- Phase 1：导入数据包 → 完整阅读含分支主线 → 选择 → 回放另一选择
- Phase 2：进入任意角色短信 → 逐条播放 → 选短信选项 → 回放
- Phase 3：分支图节点点击跳转回放；关键词搜索命中任意句并可跳转
- Phase 4：断网刷新仍可进入并阅读已缓存数据

---

*确认后我将从 Phase 0 开始实施，并先用 `scripts/` 产出一个小规模样例数据包（取几篇主线 + 一个角色短信）以便端到端联调。*
