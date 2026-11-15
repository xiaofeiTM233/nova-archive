# 《星塔旅人》粉丝工具 · 开发计划（Plan v3）

> **归档留档**（原 `docs/plan.md`）。本文是 2026-10-09 立项时的计划书，早于当前代码状态；
> §10 需求清单已按主题搬入 [`progress.md`](../progress.md)。原文留存备查，勿当现状读。
> 活跃文档索引见 [`README.md`](../README.md)。

> 项目代号：`nova-archive`
> 状态：待确认 —— 确认后进入 Phase 0
> 关联文档：[`docs/data-model.md`](../data-model.md)（数据模型与数据包规范 v3，**本计划的核心产出**）
> v3 变更：按你的确认收敛——**schema 随包（非数据）**、**Heartlink 即 pm 剧本的手机视图**、**只做剧情相关（去掉图鉴/数值）**、**不涉及多版本数据（CBT2 归数据侧）**。

---

## 0. 需求确认（我的理解）

1. **只做前端软件，数据完全外置**，不内置任何游戏文本/角色/图片/音频。
2. **Format 由我定**：现有 `{cmd,param}` JSON 是上一个 AI 的产物，非最终格式；**原始 Lua 才是真源**，我据其设计数据模型；你后续按此模型构建剧情数据库。
3. 核心功能：**剧情档案阅读器**（含分支可视化与回放）+ **Heartlink 短信模拟器**（高度还原手机界面）。
4. **视觉还原优先**，素材由你提供，我不擅自画图。
5. 技术栈 React + Vite + TS、Tailwind + shadcn/ui、Zustand、TanStack Query（按需）、React Flow（按需）、PWA、纯静态 serverless 部署。
6. 当前仅简中，预留多语言。
7. **范围**：只做剧情相关（见 §0.1）。
8. **多版本数据（正式版 / CBT2 / …）属数据侧**，不影响数据模型。

### 0.1 本轮确认的四点（已落进数据模型）
- **指令 schema 随数据包携带**：schema 是结构定义、不是具体游戏数据，合规且必要（否则 UI 无法读懂参数语义）。
- **Heartlink 就是 pm**：`pm*` 剧本即手机聊天命令流，Heartlink 是 `entry:"phone"` 的播放视图，不设独立数据集；联系人姓名/签名/地标/头像取自 `AvgContacts`。
- **只做剧情相关**：不做图鉴/数值/养成类（CG 图鉴、秘纹唱片、词典、成就、怪物、物品、命运卡、好感奖励等）。
- **不涉及多版本**：模型与数据来源解耦，CBT2 等只是「另一个数据包」。

---

## 1. 本次勘察发现（事实依据）

### 1.1 原始数据（详见 `data-model.md` §2、§6）
- **AVG 指令 schema 完整存在**：`tmp_avgcmddefine.lua` 定义 **57 条指令**（`name`/`category`/`allow`/逐参数 `类型+输入类型+选项集+中文标签`），配 `tmp_paramoption.lua` 枚举集。**参数语义无需猜测**——软件可精确理解每条命令每个位置的含义。
- **说话人名字** `avgcharacter.json`（584 条）：纯文本站**只取 `id → name`**（剧本台词只带 `avg1_103` 这类 id，需要名字表才能显示「琥珀」）；名牌色/立绘复用/头像等一律不用。
- **手机联系人表** `AvgContacts.lua`：`{icon, id, name[], signature[], landmark[]}`，含角色联系人与**群聊**（999「工作永远做不完」/998/997/996）；`SetPhone.param[2]` 即此表 id。**签名的地标来源就是它**。
- **剧本无损**：`arcx_out/lua_full/game/ui/avg/_cn/config/*.lua`（596 篇）↔ 现有 JSON 的 `{cmd,param}` 逐字段对应，命令流无丢失，**丢的是参数语义**；`pm*.lua.json` 实测就是手机聊天流（与 heartlibrary 数据逐字段一致）。
- **文本表 170 个**（`data/language/zh_cn`，扁平键 `表名.行.列`）；`pm*` 自身 `title/summary` 为 `null`，标题需由 `story/storyset*` 表补出。
- **未提取**（按「只做剧情相关」取舍后影响有限）：369 个 protobuf 数值表、剧情桥接表 `story.bytes`、以及全部资源二进制（在游戏安装目录，不在工作区）。

### 1.2 参考项目
- **stellasora-archive**：9 大类 **623 篇**（主线194/角色120/活动105/秘闻24/故事集53/NPC羁绊8/序章2/战斗气泡6/委托111）；**解析管线**（源码在上级目录 `reference/upstream-archive/`：`lua_lexer`/`lua_parser`/`command_ir`/`passes`）——真正的 Lua 数据表解析器 + 命令 IR + 语义 passes（分支帧栈、动画帧折叠、四套选项方言）；DAG 拓扑布局纯函数；`_diagnostics.json` 异常登记；离线检索索引内嵌。→ 我们**移植该解析管线**（见 [`docs/parser.md`](../../../nova-archive-data/docs/parser.md)），并覆盖同样 9 大类（由数据包声明，不写死），额外做交互式阅读器/分支回放/短信视图。
- **heartlibrary**：其 `data/{charId}_{name}/chat_XX.json` 与本地 `pm*.lua.json` 内容一致，证明**它就是 pm 的手机视图**；`signature`/`landmark` 取自 `AvgContacts`；`SetPhoneMsg.type` = 0对方文本/1本人文本/2系统/3对方表情/4本人表情；占位符 `==PLAYER_NAME==`；玩家 id `avg3_100`。

---

## 2. 整体架构与目录结构

### 2.1 分层

```
┌───────────────────────────────────────────────────────────┐
│ UI 层 features/*（档案库 / 阅读器 / 短信 / 分支图 / 检索）   │
├───────────────────────────────────────────────────────────┤
│ 状态层 core/store（Zustand：数据源 / 播放器 / 进度 / 设置）  │
├───────────────────────────────────────────────────────────┤
│ 解析/派生层 core/parse + core/passes（Lua → 命令 IR → Beat[]，供各视图共用）    │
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
- **解析层是核心**：`Lua 词法→语法→命令 IR→语义 passes` 产出 **`Beat[]`**（阅读器 / 手机视图 / 分支图 / 检索共用），对应 archive 的 IR 思想；详见 [`docs/parser.md`](../../../nova-archive-data/docs/parser.md)。
- **直接吃原始解包 Lua**：用真正的 Lua 数据表解析器（含 `\ddd` 转义解码），不依赖旧 AI 的正则 JSON。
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
│  │  ├─ search/                    # 全文检索
│  │  └─ settings/                  # 数据源管理 / 偏好 / 诊断报告
│  ├─ core/
│  │  ├─ data/
│  │  │  ├─ schema/                 # zod schema + TS 类型（对齐 data-model.md）
│  │  │  ├─ sources/                # remote-source / local-source / zip-source
│  │  │  ├─ cache.ts                # IndexedDB 持久化（离线）
│  │  │  └─ diagnostics.ts          # 导入诊断收集
│  │  ├─ parse/                     # ★ 解析器（对齐 reference/upstream-archive）
│  │  │  ├─ lua-lexer.ts            # ① 词法：Token[]（解码 \ddd 转义，带 SourcePos）
│  │  │  ├─ lua-parser.ts           # ② 语法：LuaTable（数组/命名键/括号键）
│  │  │  ├─ command-ir.ts           # ③ 命令 IR：Command(idx, cmd, param) 稳定身份
│  │  │  └─ text-rules.ts           #    文本清洗 / latin1→utf8 / 资源名判定
│  │  ├─ passes/
│  │  │  ├─ beats.ts                # ④ 命令流 → Beat[]（分支帧栈、branch_open/merge）
│  │  │  ├─ forks.ts                # ④ 四套选项方言（major/personality/generic/phone）
│  │  │  ├─ fold-animations.ts      # ④ 动画帧折叠去重
│  │  │  └─ conditions.ts           # ④ 条件标记（可选，进阶）
│  │  ├─ graph/
│  │  │  └─ layout.ts               # ⑤ DAG 分层拓扑布局（纯函数）
│  │  ├─ player/                    # 解释器状态机 + 渲染事件（消费 Beat[]）
│  │  ├─ store/                     # Zustand stores
│  │  └─ ui/                        # 设计令牌 theme.css + 游戏语义组件 primitives/
│  ├─ components/ui/                # shadcn/ui（深度改造）
│  └─ lib/                          # utils / cn / i18n(zh-CN)
├─ scripts/                         # （可选）数据包构建小工具（见 data-model.md §5）
└─ docs/
   ├─ plan.md                       # 本文档
   ├─ data-model.md                 # ★ 数据模型与数据包规范
   ├─ parser.md                     # ★ 解析管线设计（对齐参考实现）
   ├─ ui-spec.md                    # 视觉规格表（截图取样后逐步填写）
   └─ deployment.md                 # 部署说明（Phase 4）
```

---

## 3. 核心数据模型（摘要，详见 `docs/data-model.md`）

> 完整 TS 类型见 `docs/data-model.md` §4；解析算法见 `docs/parser.md`。以下为核心结论。

- **数据包入口** `manifest.json`：`schemaVersion` + 能力声明 `capabilities` + `paths` 清单。软件只认这个契约，其余按需懒加载。
- **内容目录** `catalog/collections.json`：`Collection[9 大类] → ContentGroup[]（章节/好感/活动期/结算类型）→ StoryRef[]`（轻量引用）。
- **剧本** `stories/{id}.json`：`{id,title,summary,category,entry,commands:[{cmd,param}]}` **无损**；`meta` 附出场角色/场景卡/跨篇跳转等索引。
- **指令字典** `schema/commands.json` + `schema/option-sets.json`：由 `AvgCmdDefine` 转出，让参数按「位置→类型/标签/选项集」被精确解读。
- **解析与派生**（运行时，见 [`docs/parser.md`](../../../nova-archive-data/docs/parser.md)）：`Lua 词法 → LuaTable → Command IR(idx 稳定身份) → Beat[]`；其中分支归属用**帧栈**（Begin/JumpTo/Rollover/End）、动画帧折叠去重、四套选项方言分别取位、文本槽位合并；拓扑用纯函数 DAG 布局。
- **说话人与联系人（纯文本，最小化）**：`speakers.json`（扁平「说话人 id → 名字」+ 主角名占位配置）、`contacts.json`（`AvgContacts` 归一化，含群聊，只有姓名/签名/地标文本）。**无注册表、无角色实体、无立绘/头像/表情/皮肤。**
- **Heartlink**：**无独立数据集** = `entry:"phone"` 的 pm 篇目的播放视图；会话入口由「篇目 + contacts」运行时派生。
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

### Phase 0 · 基础设施 ✅ 已完成
依赖：Tailwind v4、shadcn/ui、Zustand、TanStack Query、React Router、zod、idb、vite-plugin-pwa。
- 路由骨架 + 应用壳（首页 / 档案库 / 阅读器 / Heartlink / 搜索 / 设置）
- 数据层骨架：`manifest` 契约 + zod 校验 + `DataSource`（远程/本地）+ IndexedDB 缓存
- 主题令牌体系 + 首批游戏语义组件（依截图）
- `docs/data-model.md` 定稿 + `scripts/` 数据包构建工具雏形（供你生成数据库）
- PWA 基座
**交付物**：可运行空壳 + 数据包规范 v3 定稿 + 数据构建脚本雏形

### Phase 1 · 剧情阅读器 MVP（核心）🟡 大部分完成（缺播放引擎）
- **解析器移植**（对齐 `reference/upstream-archive`）：`lua-lexer`（含 `\ddd` 转义解码）→ `lua-parser` → `command-ir`（稳定 idx）→ `passes`（`beats` 帧栈分支归属 / 四套选项方言 / 动画帧折叠 / 文本槽位合并）；用工作区 `config/*.lua` 对拍
- 播放引擎：step / 选择→jump / 回放 / seek 至任意句（一律用 `idx` 定位）
- 档案库：9 大类目录树 + 篇目详情（分组按数据包声明）
- 阅读器 UI：标题卡、场景卡、台词框（打字机、名牌、`==RT==` 换行、`TalkType` 布局）、选项交互、自动播放/快进/回顾
- 数据源管理：远程 URL + 本地文件夹（File System Access API，降级 zip/多文件）
- 阅读进度持久化
**交付物**：导入数据包后可完整阅读含分支的主线篇章，并回放不同选择

### Phase 2 · Heartlink 短信模拟器 🟡 主体完成（缺选项分支交互）
- `SetPhoneMsg*` 五指令接入引擎；按 `SetGroupId` 聚合话题
- 手机容器 UI + 会话列表 + 聊天流（逐条播放/调速/回放）+ 表情/系统消息
- 短信内选项交互；角色档案卡（签名/地标）
- "含短信剧情的角色"入口目录
**交付物**：任意角色短信剧情完整可播，选项可回放

### Phase 3 · 分支拓扑 + 检索 🟡 检索完成；另有计划外的主线选章/线路图大项已完成
- `branch-graph`：命令流 → DAG（含 `JUMP_AVG_ID` 跨篇边、`SetChoiceRollover` 跳出、`IfTrue/EndIf` 条件）
- React Flow 拓扑页（懒加载）：节点点击回放；已选路径高亮；移动端降级为线性分支列表
- 全文检索：本地建索引（Web Worker + IndexedDB），句级命中可跳转
**交付物**：任一篇分支图 + 全文搜索可用

### Phase 4 · 打磨与交付 ⬜ 未开始（PWA 基座已就位）
- 联系人群聊会话支持（999/998/997/996 群聊视图）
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
| 8 | **schema 演进**（多语言/新字段/新版本数据） | `schemaVersion` 版本化 + zod 迁移管道；宽松解析 + 诊断 |
| 9 | **版权合规** | 仓库不含游戏资产/文本；明确免责；数据包规范提示用户自负 |
| 10 | **pm 篇目标题为空**（`title/summary` 为 null） | 标题一律由 `story/storyset*` 文本表补出；缺失时回退 id 并记诊断 |

---

## 7. 已确认决策（本轮收敛）

| # | 事项 | 结论 |
|---|---|---|
| 1 | 指令 schema 位置 | **随数据包携带**（schema 是结构定义、非游戏内容数据，合规且必要） |
| 2 | Heartlink 数据来源 | **就是 pm 剧本**；Heartlink = `entry:"phone"` 的播放视图；姓名/签名/地标取自 `AvgContacts` |
| 3 | 数据范围 | **只做剧情相关**；不做图鉴/数值/养成类 |
| 4 | 数值类 protobuf 表 | 不纳入 |
| 5 | 多版本数据（CBT2 等） | 属数据不属模型；任意版本只是「另一个数据包」 |

**仍需你提供（P0，阻塞 Phase 0 视觉）**
1. 游戏原始 UI 截图：主菜单、剧情播放界面（含选项）、章节选单、**手机 Heartlink 界面**（会话列表/聊天页/选项/表情）
2. 游戏字体（文件或字体名）

**P1（不阻塞）**：背景 / 立绘 / 头像 / BGM / 表情图 / 手机 UI 边框 等资源，供 `asset-map.json` 使用。

---

## 8. 验收标准

- 每阶段：`npm run build`（含 `tsc --strict`）+ `npm run lint` 零错误；每功能模块独立 commit（中文）
- Phase 1：导入数据包 → 完整阅读含分支主线 → 选择 → 回放另一选择
- Phase 2：进入任意角色短信 → 逐条播放 → 选短信选项 → 回放
- Phase 3：分支图节点点击跳转回放；关键词搜索命中任意句并可跳转
- Phase 4：断网刷新仍可进入并阅读已缓存数据

---

*确认后我将从 Phase 0 开始实施，并先用 `scripts/` 产出一个小规模样例数据包（取几篇主线 + 一个角色短信）以便端到端联调。*

---

## 9. 进度快照（2026-10-11）

### 已完成

**基础设施**：路由壳/导航、数据层（远程+本地数据源、IndexedDB 缓存、zod 校验）、PWA 基座、主题令牌 + 游戏语义组件库（风格页 `/style` 可查）、`docs/*` 规范三件套。

**数据管线**（`scripts/build-data-package.ts`，`npm run build:data`）：
- Lua → 无损命令流 596 篇；集合目录 9 大类；说话人表；联系人表（含 Chat 表 protobuf 解码：pm → 联系人权威映射、标题「联系人 · 第N话」）
- **线路图 `mainline-topo.json`**：Story 配置表（protobuf）解码 → 章/节点/边/列时间轴；两套列规则（f3 章按映射分列；无 f3 章同编号合列）；车道分配 + 列内去重叠；模型见 `data-model.md §4.11`
- **`npm run serve:data`**：本地数据包服务器（4174，CORS），配套内置源与启动自动重连

**阅读器**（纯全文模式）：章节目录（档案库 9 大类）、Beat 渲染（台词/气泡/场景/话题/选项）、魔术字与 Unity 标记、Ruby 注音（空体注音=位置型魔术字，绝对定位悬浮）、变体切换、`==PLAYER_NAME==` 主角名（默认「魔王」，玩家行说话人名同步）、阅读偏好（字号/去断行）、进度记忆、`?at=` 检索定位高亮。

**心链（Heartlink）**：联系人会话列表（点击切换）、聊天流逐条播放（暂停/倍速/跳过/重播）、选项呈现（玩家侧候选气泡样式）、BE 终局卡展示。

**主线选章 + 线路图**（计划外新增）：`/mainline?chapter=N`（海报卡/胶囊双模式选章 + 拖动 + 嵌单章线路图）、`/graph?map=mainline`（整图页，图源注册表为活动图预留）；SVG 画布（时间胶囊竖排、连线间隙圆珠、按列播放…）与节点 tooltip（介绍/时间/预览图槽）。

**检索**：句级索引（台词/气泡/选项）、进度条、分类/说话人筛选、命中跳转 + 阅读器闪烁定位。

**单篇分支**：`/branch` 懒加载 DAG 页（纯函数布局 + 线性列表回退 + 节点跳转）。

**播放引擎（2026-10-11 本轮补完）**：
- **共享播放会话层 `core/player/session.ts`**：step 推进 / pick 选择→jump / seek 确定性重放，阅读器与心链共用
- **阅读器播放模式**（`/reader` 全文|播放切换）：打字机（`TypewriterText`，markup/ruby/占位符全兼容）、选项交互（已选高亮/未选淡化）、自动播放+倍速、上一句/快进/从头重播（清 picks 可重选分支）、播放进度+分支选择持久化（`ReaderProgress.mode`）
- **心链选项分支**：`PhoneChoicePanel` 点选→JumpTo 分支续播、已选显示为玩家气泡、重播可重选、快进自动选首项
- **群聊会话**：`contact.kind=group` 气泡上方显示发送者名
- **检索工程化**：`search-worker`（Beat 提取出主线程）+ IndexedDB 持久化（数据包指纹失效）+ **随包预置索引**（`search/search-index.json` 16MB，构建脚本经 `core/passes/beats.extractDocs` 生成，`capabilities.search` 声明）
- **PWA 运行时缓存**：`nova-data`（SWR）缓存数据包 JSON，断网可读已浏览内容
- **部署文档** `docs/deployment.md`（CF Pages / Vercel / GH Pages + 数据包 CORS 托管 + 离线验证方法）

**样式回归修复（同日）**：69d81e3（shadcn 引入）埋下两处全局回归——① `text-10px` 非 v4 默认 utility 且 @theme 无令牌 → 全站 14 处小标签 16px 巨大化（「心声胶囊变难看」）；② `rounded-pill/game/card/phone` 自定义令牌类不被 tailwind-merge 默认识别 → `rounded-[3px]` 等方角覆盖失效（标签变全圆胶囊）。修复：@theme 补 `--text-10px` 令牌；`cn.ts` 用 `extendTailwindMerge` 登记自定义令牌组。另修空体注音（`<r=x></r>` 位置型）锚点——0 高 inline-block 从基线上浮会盖住字身，新增 `.ss-ruby-empty`（`height: 1lh; vertical-align: bottom`）使注音悬浮于行顶；TypewriterText 补空体注音 token（此前播放模式整条丢失）。

**==SEXn== 语义纠正（同日）**：此前误将 ==SEXn== 实现为「前后分段变体」（splitVariants 切段 + 段选）。实际语义是**行内性别代词占位符**——词表来自 preset 的 `AvgUIText.lua` SEX 表（==SEX1==→她/他、==SEX2==→姐姐/哥哥、==SEX3==→大姐姐/大哥哥……每条 {女主词[], 男主词[]}）。重构：build 脚本解析 AvgUIText.SEX → `sex-words.json`（manifest `capabilities.sexWords`/`paths.sexWords`）；markup 解析 ==SEXn== 为代词节点；设置页改「主角性别（女/男）」取词；数据包缺失词表或未知编号时回退「TA」。

### 未完成（按优先级）

1. **心链群聊身份区分**：群聊视图已显示发送者名；头像/颜色区分待素材
2. **检索 Worker 增量**：随包预置索引已落地（`capabilities.search` + `search/search-index.json`）；多语言分词等进阶
3. **线路图扩展**：活动线路图数据源、节点预览图（`image` 字段已留位）
4. 素材依赖：游戏内字体/立绘/手机 UI 边框等（如有）替换占位样式
5. 部署执行：`docs/deployment.md` 已定稿，待实际部署到目标平台

---

## 10. 需求全量清单（用户提出 · 按主题归类）

状态：✅ 已完成 · 🟡 部分 · ⬜ 未做 · ↩️ 已撤销/被否

### A. 数据与数据包

| # | 需求 | 状态 |
|---|---|---|
| A1 | pm 篇目要有自己的名称，从数据里找（最终：Chat 表映射 → 标题「联系人名 · 第N话」，contactId 用权威值） | ✅ |
| A2 | 主角叫「魔王」不叫「塞拉」；不改数据包，前端默认写「魔王」（设置可改） | ✅ |
| A3 | 排序日期与实际日期是两个概念，不能混（`colTimes` 排序轴 / `node.time` 实际时间） | ✅ |
| A4 | 游戏线路图列位不是编号对齐——按游戏实现（时间轴/f3 映射；两套章规则） | ✅ |
| A5 | 同一数字（08A/08B/08C）必须在同一列；缺号时连线往后延 | ✅（无 f3 章同编号合列） |
| A6 | 只有第九章（遥远的塔）排序对不行——全部章的排序都要对 | ✅（f3 同章段校验 + 两套规则） |
| A7 | 战斗关（BT）顺序要按游戏插位，不能跑到章首/章尾 | ✅（组序=最长路深度） |
| A8 | 04A/04B 不能消失（实际是同格重叠） | ✅（车道修复 + 列内去重叠） |
| A9 | 「全部重新解数据」，不要补丁式修复 | ✅（全量重建 + 规则按数据事实重写） |
| A10 | 数据包服务器要能跑（`npm run serve:data`）、内置源地址正确 | ✅ |
| A11 | 已连接却提示「尚未配置数据源」——刷新后要能自动接上 | ✅（lastActive 持久化 + 启动重连） |
| A12 | 报错要看得清（不要一闪而过、不要误导文案、重试别太快） | ✅（错误面板常驻 + 8s 超时 + 失败清 lastActive） |
| A13 | `Unexpected token '<'` 类错误要说人话（服务器没跑 / 地址不对） | ✅（HTML 响应检测） |
| A14 | 远程数据源支持选择内置数据源 | ✅（设置页内置源 + serve:data） |
| A15 | `06x5`=6.5 才是特别篇；`sp` 不是一章、**不应放在线路图里** | 🟡（6.5 已归 ch7；sp 是否应在线路图隐藏待确认） |
| A16 | ABC 是**分叉线路**（不是选项），非连续也不汇合 | ✅（车道/列位按分叉语义） |
| A17 | 时间胶囊应该放在**每一列的顶部** | ✅（colTimes 列顶渲染） |
| A18 | BT 关卡要能点进去，绑定 `bbm{章节}_{bt}` | ✅（storyId 回退匹配） |
| A19 | 简称应遵循原始脚本 + 映射逻辑（storyId） | ✅（script/storyId 双字段） |

### B. 阅读器与排版

| # | 需求 | 状态 |
|---|---|---|
| B1 | 注音不能歪（空体 `<r=x></r>` 悬空问题） | ✅ |
| B2 | 注音只浮在字上方，不影响下方排版（不撑行高/字距） | ✅ |
| B3 | `<r=...>` 是位置型魔术字：从标记自身位置居中上浮，不包裹/抓取周围字 | ✅ |
| B4 | 玩家行说话人名要跟随设置的主角名 | ✅ |
| B5 | 检索命中可跳转并高亮定位（`?at=`） | ✅ |
| B6 | 选项 tag 不要过大；只有一个选项时不显示序号 | ✅ |
| B7 | 设置页支持魔术字相关开关（字号/去换行） | ✅（honorSize / stripBreaks） |
| B8 | 短信「短信 ·」标识弱于 sa 的 tag 标识风格 | 🟡 |
| B9 | 记录面板重构为两卡片（剧情信息 / 剧情记录，参考 sa 对比度） | ⬜ |

### C. 心链（Heartlink）

| # | 需求 | 状态 |
|---|---|---|
| C1 | 心链选项要和气泡一样大，不要大卡片 | ✅ |
| C2 | 联系人要能点击切换 | ✅ |
| C3 | 心链要有播放模式（逐条播放） | ✅（暂停/倍速/跳过/重播） |
| C4 | 心声/话数胶囊样式 | 🟡 待用户截图确认「难看」的具体点 |
| C5 | 选项可点选并影响后续分支（互动式播放） | ✅（阅读器播放模式 + 心链 PhoneChoicePanel；重播可重选） |

### D. 主线选章与线路图

| # | 需求 | 状态 |
|---|---|---|
| D1 | 「拓扑」应是主线选章线路图（参考 plan 的选章设计） | ✅（后持续迭代） |
| D2 | 一章一条线（不折行、不叠加） | ✅ |
| D3 | 落地页视觉必须与风格页一致（不得自写样式） | ✅ |
| D4 | 线路内组件全部用原语规格（TimePill / TopoLink 线珠 / Chip / 海报卡语言） | ✅ |
| D5 | 终局白框：圆角 + 半透明 + 无描边；垫在主卡背后；不影响主卡自身放大 | ✅（多轮迭代，-inset 外扩） |
| D6 | 白框宽度扩展 | ↩️ 已按用户要求撤销 |
| D7 | 终局卡：高度压缩、「终局」字样加粗黑体、与标题同大 | ✅ |
| D8 | 时间胶囊不要叠撞 | ✅（同列竖排 + 去重） |
| D9 | 移除底部图例说明 | ✅ |
| D10 | 章节海报卡要有卡片背景 + 支持拖动 + 可切回胶囊模式 | ✅ |
| D11 | 切换按钮只留「切换」二字且不加粗 | ✅ |
| D12 | 全站细滚动条；海报卡高亮（左/右/顶）不能被裁 | ✅ |
| D13 | 章节胶囊要跟风格页一样大（用 PillTabs） | ✅ |
| D14 | BT 节点图标是两把交叉的刀 | ✅ |
| D15 | 白框要有圆角 | ✅（补 `--radius-card` 令牌） |
| D16 | 节点 tooltip：关卡介绍 + 时间 +（将来）预览图；信息紧凑、缩小、贴近卡片 | ✅ |
| D17 | 连接线与主卡之间留一点间隔 | ✅ |
| D18 | 主线选章与线路图分开；主线各章页面分离；各章页内自带选章并嵌线路图 | ✅ |
| D19 | 每个线路图一个页面（类似每篇剧情一页） | ✅（`?map=key` 注册表） |
| D20 | 活动线路图 / 线路节点预览图 | ⬜（结构已留位：`GRAPH_MAPS`、`node.image`） |
| D21 | 卡片样式与连接线参考游戏样式 | ✅（TopoNode / TopoLink 规格） |
| D22 | 鼠标按住拖动背景平移 | ✅（useDragScroll） |
| D23 | 非真终局都叫 BE：灰卡小卡 + 白卡框住所属剧情 | ✅（BeCard + 白框） |
| D24 | 汇合连线形状（「>」斜线）与分叉视觉正确 | ✅ |
| D25 | 使用 shadcn/ui 优化 UI 组件（配色仍游戏配色，排版基本不变） | ✅（69d81e3） |
| D26 | 移除「分支拓扑」入口 | ✅（导航已无；`/branch` 仅保留直达） |
| D27 | 主线剧情要可点选；阅读器卡片统一样式 | ✅ |
| D28 | 不要特殊节点卡片（真·终局等按游戏形态） | 🟡 |

### E. 工程与文档

| # | 需求 | 状态 |
|---|---|---|
| E1 | 推进 Phase 3（全文检索） | ✅ |
| E2 | 落盘同步进度：做了什么 / 还没做什么 | ✅（§9） |
| E3 | 数据模型要可见、不混乱（写清楚） | ✅（`data-model.md §4.11`） |
| E4 | 本文档：全量需求提取与归档 | ✅（§10；**提问原文全量归档见 `docs/user-prompts.md`**） |
| E5 | 严格遵循 plan.md 与用户指定的参考设计，不得丢上下文乱做 | ✅（§10 归档即为此约束） |

### F. 早期会话（设计定稿阶段，汇总自 plan.md §0-§8 / data-model.md）

| # | 需求 | 状态 |
|---|---|---|
| F1 | 数据范围只做剧情（不做图鉴/数值/养成类） | ✅ |
| F2 | Heartlink = pm 剧本的手机视图，不设独立数据集 | ✅ |
| F3 | 内容与软件彻底解耦：软件不内置任何游戏数据，一切来自数据包 | ✅ |
| F4 | 无损优先：原始命令流 `{cmd,param}` 原样保留，阅读视图运行时派生 | ✅ |
| F5 | 语义靠字典：指令 schema（非数据）随包携带，UI 按位置读参数 | 🟡（当前渲染有针对性解析；schema 字典未随包） |
| F6 | 纯文本站：无角色实体/注册表，只有扁平说话人名字表 + 主角名占位 | ✅ |
| F7 | 9 大类内容目录（与 stellasora-archive 对齐） | ✅ |
| F8 | 多版本数据（CBT2 等）只是另一个数据包，模型与来源解耦 | ✅ |
| F9 | 参考项目对齐：stellasora-archive（目录/分支拓扑/编译管线）、heartlibrary（手机视图） | ✅ |
| F10 | 解析器移植：lexer（`\ddd` 转义）→ parser → command-ir（稳定 idx）→ passes（帧栈分支归属/四种选项方言/文本槽位合并） | ✅ |
| F11 | 播放引擎：step / 选择→jump / 回放 / seek（一律 idx 定位） | ✅（`core/player/session.ts`；阅读器播放模式与心链已接入） |
| F12 | 阅读器 UI：打字机、名牌、`==RT==` 换行、选项交互、自动播放/快进/回顾、标题卡/场景卡 | ✅（播放模式已落地；标题卡/场景卡以文本卡呈现，游戏样式过场待素材） |
| F13 | 阅读进度持久化 | ✅ |
| F14 | 数据源管理：远程 URL + 本地文件夹（File System Access，含多文件兜底） | ✅ |
| F15 | 内置小规模样例数据包（主线若干篇 + 一个角色短信）端到端联调 | ✅ |
| F16 | 命令行数据构建工具（`scripts/`，供用户生成数据包） | ✅ |
| F17 | Heartlink 五指令接入 + `SetGroupId` 聚合话题 + 表情/系统消息 + 角色档案卡 | ✅（选项交互已落地） |
| F18 | 群聊会话视图（999/998/997/996 群聊） | ✅（发送者名条已显示；头像区分待素材） |
| F19 | 分支拓扑：命令流→DAG（含跨篇 JUMP、`SetChoiceRollover`、`IfTrue/EndIf`）；节点点击回放；已选路径高亮；移动端线性列表 | ↩️ 单篇分支页已按 D26 移除；分支体验由播放模式（选项交互/路径记忆）承担 |
| F20 | 全文检索：本地索引（Web Worker + IndexedDB）、句级命中跳转 | ✅（Worker 分批提取 + IndexedDB 持久化 + 随包预置索引三级管线） |
| F21 | UI 风格还原：依游戏截图（主菜单/剧情播放/章节选单/手机界面）；素材由用户提供（字体等） | 🟡（截图已还原主要组件；游戏字体未接入） |
| F22 | PWA 离线：断网刷新仍可阅读已缓存内容 | 🟡（`nova-data` 运行时缓存已配置，待部署后实测断网） |
| F23 | 部署：纯静态（Cloudflare Pages / Vercel / GitHub Pages）+ 部署文档 | 🟡（`docs/deployment.md` 已定稿，待执行部署） |
| F24 | 工程纪律：`tsc --strict` + ESLint 零错误；每功能模块独立中文 commit | ✅ |
| F25 | 验收口径：Phase 1 完整阅读含分支主线并回放不同选择；Phase 2 短信逐条播放+选项回放；Phase 3 拓扑跳转+检索跳转；Phase 4 断网可用 | ✅（1/2/3 已达成；4 待部署后实测） |



