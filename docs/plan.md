# 《星塔旅人》粉丝工具 · 开发计划（Plan v1）

> 项目代号：`nova-archive`（工作目录名）
> 状态：待确认 —— 确认后进入 Phase 0

---

## 0. 需求确认（我的理解）

1. **纯前端软件，数据完全外置**：不内置任何剧情文本 / 角色数据 / 图片 / 音频。用户本地导入或配置远程数据源。
2. **两大核心功能**：
   - **剧情档案阅读器**（参考 stellasora-archive）：主线 / 特别篇 / 角色个人剧情 / CG / 气泡剧场 / 活动剧情，带分支抉择可视化与回放。
   - **Heartlink 短信模拟器**（参考 heartlibrary）：高度还原游戏内手机短信界面，多话切换、选项分支、逐条播放、回放。
3. **视觉还原优先**：仿游戏内 UI 风格；素材由用户提供，软件不擅自画图。
4. 技术栈：React + Vite + TS、Tailwind + shadcn/ui（深度定制）、Zustand、TanStack Query（按需）、React Flow（按需）、PWA 友好、可部署 serverless（纯静态）。
5. 已有数据勘察基础（见 §1），数据格式以现有解包产物为准设计适配层。

---

## 1. 数据勘察结论（计划的事实依据）

已扫描工作区上级目录，可用数据资产：

| 资产 | 位置（上级目录） | 说明 |
|---|---|---|
| 剧本 JSON ×596 | `StellaSora_剧情文本/剧本JSON/*.lua.json` | `{ id, title, summary, commands:[{cmd, param}] }` 命令流格式 |
| 剧本 Markdown ×597 | `StellaSora_剧情文本/剧本/*.md` | 可读版（参考，不作为软件输入） |
| 说话人映射 | `StellaSora_剧情文本/说话人映射.json` | `avg1_103 → 琥珀` 等 |
| 文本表 ×170 | `StellaSora_剧情文本/文本表/*.json` | `story.json`、`chapter.json`、`character.json`、`uitext.json` 等（UI 文案/章节结构/角色信息的权威来源） |
| 索引 | `StellaSora_剧情文本/索引.md` | 596 篇目录（文件名规律：stm 主线 / stsp 特别篇 / pm 角色个人 / cg CG / bbm 气泡剧场 / stev 活动 / dp 约会） |
| CBT2 版 | `StellaSora_CBT2_剧情文本/` | 114 篇旧版剧本（可选支持） |
| 参考实现 | `stella-story-player/` | 已有的纯文本播放器（可参考其分支跳转语义实现，但它默认把数据打进包内——我们不做） |

**命令流指令集**（全量统计，596 篇共约 40 万条指令，70 种指令）关键项：

- **对话类**：`SetTalk`（台词，param 含说话人键 + 富文本标记如 `==RT==`换行 `==W==`停顿）、`SetMainRoleTalk`（主角说话）、`SetBubble`（气泡对话）、`SetIntro`（话数标题卡）、`SetSceneHeading`（场景时间卡）
- **选项分支**（4 套语义）：
  - `SetChoiceBegin / SetChoiceJumpTo / SetChoiceRollover / SetChoiceEnd` —— 普通剧情选项
  - `SetMajorChoice*` —— 大选项（带图标项的地图式选择）
  - `SetPersonalityChoice*` —— 性格倾向选项
  - `SetPhoneMsgChoice*` —— 短信内选项
  - 跳转语义：选项组 id + 所选下标，`JumpTo` 指令把播放点移回/移向对应分支段（参考实现已验证可行）
- **Heartlink 短信**：`SetPhone`（开启会话，含联系人 id）、`SetPhoneMsg`（消息，10733 条）、`SetPhoneMsgChoice*`、`SetPhoneThinking`（"对方正在输入"）
- **舞台演出类**：`SetBg / CtrlBg / SetStage / CtrlStage / SetChar / CtrlChar / SetCharL2D / CtrlL2D / SetFrontObj / SetFx / SetBGM / SetAudio / SetFilm / PlayVideo` 等
- **流程控制**：`Wait / Clear / SetGoOn / SetEnd / JUMP_AVG_ID`（跨篇跳转，如进入 B 分支篇目）、`IfUnlock / IfUnlockElse / IfUnlockEnd`（条件，如解锁检查）
- 其余低频指令约 20 种（`SetHeartBeat`、`NewCharIntro`、`GetEvidence` 等）

**结论**：数据本质是"类字节码命令流"。软件应以**无损原始层 + 语义解释层**双层建模，未知指令安全忽略并记日志，保证向前兼容。

---

## 2. 整体架构与目录结构

### 2.1 架构分层

```
┌─────────────────────────────────────────────────┐
│  UI 层（features/*，游戏风格组件，只消费语义数据）  │
├─────────────────────────────────────────────────┤
│  状态层（Zustand：播放器状态 / 阅读进度 / 设置）    │
├─────────────────────────────────────────────────┤
│  引擎层（core/player：命令流解释器 = 状态机）       │
├─────────────────────────────────────────────────┤
│  数据层（core/data：Schema + 适配器 + 数据源提供方）│
├─────────────────────────────────────────────────┤
│  平台层（IndexedDB 缓存 / PWA / 文件系统访问 API） │
└─────────────────────────────────────────────────┘
```

关键原则：
- **数据层与 UI 层严格分离**：`features/*` 不直接触碰原始 JSON，只消费 `core/data` 产出的强类型模型。
- **引擎与渲染解耦**：命令解释器输出"渲染指令事件流"（显示台词、切背景、弹选项……），UI 订阅渲染。这样换皮（阅读器模式 / 短信模式）不改引擎。
- **数据包驱动一切内容**：目录结构、分类、说话人名字、资源映射全部来自数据包。

### 2.2 目录结构

```
nova-archive/
├─ public/
│  └─ icons/                      # PWA 图标（用户提供）
├─ src/
│  ├─ app/                        # 应用壳
│  │  ├─ routes.tsx                # 路由（React Router 或 TanStack Router）
│  │  ├─ App.tsx
│  │  └─ providers.tsx            # Query / Theme / I18n Provider
│  ├─ features/
│  │  ├─ library/                 # ① 档案库：目录浏览、筛选、篇目详情
│  │  │  ├─ components/
│  │  │  └─ hooks/
│  │  ├─ reader/                   # ② 剧情阅读器（核心）
│  │  │  ├─ components/            # 台词框、名牌、选项卡、标题卡、场景卡…
│  │  │  ├─ ReaderScreen.tsx
│  │  │  └─ hooks/                 # 打字机、自动播放、快进
│  │  ├─ heartlink/                # ③ 短信模拟器
│  │  │  ├─ components/            # 手机外框、气泡、会话列表、输入框…
│  │  │  └─ HeartlinkScreen.tsx
│  │  ├─ branch-graph/             # ④ 分支可视化（React Flow，懒加载）
│  │  ├─ search/                   # ⑤ 全文检索
│  │  └─ settings/                  # ⑥ 数据源管理、偏好
│  ├─ core/
│  │  ├─ data/
│  │  │  ├─ schema.ts               # zod schema：数据包契约
│  │  │  ├─ types.ts               # 领域类型（Story, StoryIndex…）
│  │  │  ├─ adapters/              # 原始命令流 → 领域模型
│  │  │  │  ├─ command-parser.ts   # cmd/param → 强类型指令联合
│  │  │  │  ├─ branch-analyzer.ts  # 命令流 → 分支图（DAG）
│  │  │  │  └─ text-markup.ts      # ==RT==/==W== 富文本解析
│  │  │  ├─ providers/
│  │  │  │  ├─ remote-source.ts    # 远程 manifest + 文件拉取
│  │  │  │  ├─ local-source.ts     # File System Access API / zip 导入
│  │  │  │  └─ index.ts            # DataSource 统一接口
│  │  │  └─ cache.ts               # IndexedDB 持久化（离线）
│  │  ├─ player/
│  │  │  ├─ interpreter.ts          # 命令流状态机（step/jump/branch）
│  │  │  ├─ render-events.ts        # 引擎输出事件定义
│  │  │  └─ commands/              # 各指令 handler 注册表
│  │  ├─ store/
│  │  │  ├─ dataSourceStore.ts     # 当前数据源、加载状态
│  │  │  ├─ playerStore.ts         # 播放器运行时状态
│  │  │  └─ progressStore.ts       # 阅读进度（persist 到 IndexedDB）
│  │  └─ ui/                        # 设计系统 token 与基础组件（游戏风格）
│  │     ├─ theme.css               # @theme 游戏色彩/字体/圆角 token
│  │     └─ primitives/            # GameButton, GamePanel, GameDialog…
│  ├─ components/ui/                 # shadcn/ui（深度改造版）
│  ├─ lib/                          # utils / cn / i18n（zh-CN，预留扩展）
│  └─ main.tsx
├─ scripts/
│  └─ build-index.mjs              # （可选）数据打包辅助 CLI，方便用户组装数据包
└─ docs/
   ├─ plan.md                       # 本文档
   └─ data-package.md              # 数据包格式规范文档（供用户制作数据包）
```

---

## 3. 核心数据接口（TypeScript 初步设计）

### 3.1 原始层（无损）

```ts
/** 剧本原始命令（与解包 JSON 逐字段对应，未知指令也保留） */
interface RawStoryCommand {
  cmd: string;
  param: unknown[];
}

interface RawStory {
  id: string;              // "stm01_01.lua"
  title: string;           // "第一话 梦醒时分"
  summary: string;          // 章节概要（章节选单同款文案）
  commands: RawStoryCommand[];
}
```

### 3.2 数据包契约（外置数据的统一入口）

```ts
/** manifest.json —— 数据包自描述 */
interface DataManifest {
  schemaVersion: 1;              // 数据包格式版本，软件据此做兼容
  name: string;                  // "StellaSora 剧情存档"
  version: string;               // 数据包版本，如 "2026.10.07"
  locale: 'zh-CN';               // 简中（预留多语言：string[]）
  capabilities: {                // 能力声明，软件按需启用功能
    stories: boolean;            // 剧本
    heartlink: boolean;          // 短信数据
    textTables: boolean;        // 文本表（UI 文案、章节结构等）
    assets: boolean;            // 资源映射（背景/立绘/音频，用户可选提供）
  };
}

/** index.json —— 篇目目录 */
interface StoryIndexEntry {
  id: string;                   // "stm01_01"
  fileName: string;             // "stm01_01.lua.json"
  title: string;
  summary?: string;
  category: StoryCategory;       // 见下
  chapterGroup?: string;        // 所属章节组（主线按章归组）
  characterId?: string;         // 角色剧情归属
  tags?: string[];
}

type StoryCategory =
  | 'mainline'      // stm 主线
  | 'special'       // stsp 特别篇
  | 'character'     // pm 角色个人剧情
  | 'cg'            // cg CG 剧情
  | 'bubble'        // bbm 气泡小剧场
  | 'event'         // stev 活动
  | 'dating';       // dp 约会

/** 数据源统一接口（本地导入与远程配置共用） */
interface DataSource {
  readonly kind: 'remote' | 'local';
  readonly id: string;
  readonly name: string;
  getManifest(): Promise<DataManifest>;
  getIndex(): Promise<StoryIndexEntry[]>;
  getStory(id: string): Promise<RawStory>;
  getCharmap(): Promise<Record<string, string>>;        // avg1_103 → 琥珀
  getTextTable(name: string): Promise<unknown>;          // 文本表按名取
  getAssetUrl?(ref: string): Promise<string | null>;     // 资源映射（可缺省）
}
```

### 3.3 语义层（解释引擎的输入输出）

```ts
/** 强类型指令（discriminated union，仅覆盖已确认语义的指令） */
type StoryCommand =
  | { t: 'talk'; speakerId: string; text: RichText; voice?: string }
  | { t: 'mainRoleTalk'; speakerId?: string; text: RichText }
  | { t: 'bubble'; speakerId: string; text: RichText; tag?: string }
  | { t: 'phoneMsg'; speakerId: string; text: RichText }
  | { t: 'phoneSession'; contactId: string }              // SetPhone
  | { t: 'phoneThinking'; text: RichText }                 // 正在输入
  | { t: 'choice'; group: ChoiceGroup }                   // 4 类选项统一
  | { t: 'jump'; target: JumpTarget }                     // SetChoiceJumpTo / JUMP_AVG_ID
  | { t: 'bg'; resource: string; effect?: string }
  | { t: 'bgm' | 'audio'; resource: string }
  | { t: 'stage'; /* 场景切换 */ }
  | { t: 'wait'; seconds: number }
  | { t: 'goOn' }                                          // 点击继续
  | { t: 'clear' }
  | { t: 'end' }
  | { t: 'intro'; episode: string; title: string; summary: RichText }
  | { t: 'sceneHeading'; time: string; date: string; place: string }
  | { t: 'unknown'; raw: RawStoryCommand };                // 安全兜底

interface RichText {
  segments: Array<
    | { type: 'text'; value: string }
    | { type: 'lineBreak' }        // ==RT==
    | { type: 'pause' }             // ==W== 打字机停顿
    | { type: 'size'; value: number; children: RichText }   // <size=47>
  >;
}

interface ChoiceGroup {
  kind: 'normal' | 'major' | 'personality' | 'phoneMsg';
  groupId: string;
  options: ChoiceOption[];        // 文案来自 SetChoiceBegin param 数组
}

/** 分支分析产物：命令流 → DAG，供可视化与"回放任意选择" */
interface BranchGraph {
  nodes: Array<{
    id: string;                    // 命令下标或选项组 id
    kind: 'linear' | 'choice' | 'jumpTarget';
    label?: string;
    commandIndex: number;
  }>;
  edges: Array<{ from: string; to: string; label?: string }>; // label = 选项文案
}
```

### 3.4 引擎输出（渲染事件，UI 只认这个）

```ts
type RenderEvent =
  | { e: 'showDialogue'; speakerName: string; text: RichText }
  | { e: 'showPhoneMessage'; from: 'me' | string; text: RichText }
  | { e: 'showChoices'; group: ChoiceGroup }
  | { e: 'changeBg'; resource: string | null }
  | { e: 'playBgm'; resource: string | null }
  | { e: 'showTitleCard'; title: string; episode: string; summary: RichText }
  | { e: 'showSceneHeading'; text: string }
  | { e: 'waitForClick' } | { e: 'wait'; seconds: number }
  | { e: 'end' };
```

> 以上为初步设计，进入实现前会用 zod 写出完整校验 schema，确保导入数据即时报错、错误信息友好。

---

## 4. UI 风格还原技术策略

### 4.1 依赖你提供素材（我不会擅自画图）

| 素材 | 用途 | 优先级 |
|---|---|---|
| 游戏原始 UI 截图（主界面/剧情对话/章节选单/手机短信界面） | 视觉规格取样 | **P0，Phase 0 前提供** |
| 游戏字体文件（或确认字体名） | 对话正文、标题 | P0 |
| 背景 / 立绘 / 头像 / BGM（可选） | 演出增强；不提供则以纯文本+氛围色优雅降级 | P1 |
| 图标（关闭、设置、播放控制等） | UI 控件 | P1（无则用简洁线条图标替代并说明） |

### 4.2 Tailwind 主题策略（CSS-first，Tailwind v4）

```css
/* core/ui/theme.css 示意 */
@theme {
  /* 游戏取色：待截图到位后用取色器确定，先占位 */
  --color-ss-bg-deep:   #0b0e1a;   /* 深空底 */
  --color-ss-bg-panel:  #141a2e;
  --color-ss-accent:    #d4a94e;   /* 金色描边 */
  --color-ss-text:      #e8e4d8;
  --color-ss-choice:    #3a4a7a;

  --font-story: "SourceHanSerif", serif;    /* 剧情正文（待定） */
  --font-ui: "SourceHanSans", sans-serif;

  --radius-game: 2px;     /* 游戏多为锐利小圆角 */
  --shadow-game: 0 4px 24px rgb(0 0 0 / 0.45);
}
```

- 所有游戏视觉参数（色板 / 字号阶梯 / 圆角 / 阴影 / 动效时长曲线）收敛为 **语义 token**，不散落任意值；确需任意值（微调定位）允许但不许成片。
- 建立一份 `docs/ui-spec.md`「视觉规格表」：每张你提供的截图 → 提取参数（取色、间距、字号）→ 记录入表 → 实现。保证还原有据可查、可复查。
- 对话框 / 选项卡 / 标题卡做成 `core/ui/primitives` 里的**游戏语义组件**（`GameDialog`、`ChoiceList`、`TitleCard`…），shadcn/ui 仅用于底层无风格行为（弹层、滚动条、焦点管理），样式全部覆写。

### 4.3 Heartlink 还原要点

- 固定 **手机容器视口**（如 375×812 居中，桌面端展示手机外框），内部 100% 还原游戏手机界面：会话列表、聊天气泡（左右、圆角、颜色）、时间戳、"正在输入…"动效、选项消息样式。
- 播放交互：逐条自动播放（可调速）+ 点击快进；`SetPhoneMsgChoice` 弹出为游戏内样式的选项按钮。
- 多话切换 = 同一联系人（角色）下多 `SetPhone` 会话列表。

### 4.4 剧情阅读器还原要点

- 舞台布局：背景层（`SetBg`/`CtrlBg` 背景图或氛围渐变降级）→ 立绘层（有素材时）→ 台词框层（游戏同款：底部对话框 + 说话人名牌 + 打字机）。
- `SetIntro` 标题卡、`SetSceneHeading` 场景卡按游戏样式做全屏过场。
- 自动播放 / 快进 / 回顾（对话记录） / 从任意句重播 / 章节内进度持久化。

---

## 5. 阶段划分与交付物

### Phase 0 · 基础设施（1 个里程碑）
**目标**：骨架能跑、风格能定。
- [ ] 依赖引入：Tailwind v4、shadcn/ui、Zustand、TanStack Query、React Router、zod、idb（IndexedDB 封装）
- [ ] 路由骨架 + 应用壳（首页 / 档案库 / 阅读器 / Heartlink / 设置，占位页）
- [ ] 数据层骨架：`DataManifest` / `DataSource` 接口 + zod 校验 + IndexedDB 缓存
- [ ] 主题 token 体系 + 首批游戏语义组件（基于你提供的截图）
- [ ] PWA 基座（vite-plugin-pwa）
- **交付物**：可运行的空壳应用 + `docs/data-package.md` 数据包规范 v1 + `docs/ui-spec.md` 视觉规格表初版
- **Commit 策略**：每完成一项独立提交（中文 commit message）

### Phase 1 · 剧情阅读器 MVP（核心）
**目标**：能完整读一篇主线剧情，含选项分支。
- [ ] 命令解析器：原始命令流 → 强类型指令（覆盖 talk/bubble/choice/jump/bg/wait/intro/sceneHeading 等高频指令，未知指令日志降级）
- [ ] 播放引擎状态机：step / 选选项 → jump / 回放 / seek 到任意句
- [ ] 档案库：目录浏览（按分类/章节组/角色筛选）→ 篇目详情（概要、入口）
- [ ] 阅读器 UI：标题卡、场景卡、台词框（打字机、名牌、`==RT==` 换行）、选项分支交互、自动播放/快进/对话记录
- [ ] 阅读进度持久化（读到哪篇哪句）
- [ ] 数据源管理：远程 URL 配置 + 本地文件夹导入（File System Access API，降级 zip 上传）
- **交付物**：导入本地数据后可完整阅读 stm01_01（含分支选择与重选）

### Phase 2 · Heartlink 短信模拟器
**目标**：高度还原手机短信体验。
- [ ] `SetPhone / SetPhoneMsg / SetPhoneThinking / SetPhoneMsgChoice*` 指令接入引擎
- [ ] 手机容器 UI + 会话列表 + 聊天流（逐条播放、调速、回放）
- [ ] 短信内选项交互（游戏内样式按钮）
- [ ] 从篇目中提取"含 Heartlink 的剧情"清单，作为 Heartlink 入口目录
- **交付物**：pm10301 等角色剧情中短信段落完整可播

### Phase 3 · 分支可视化 + 检索
- [ ] `branch-analyzer`：命令流 → BranchGraph DAG（基于 4 套 choice/jump 语义 + `JUMP_AVG_ID` 跨篇跳转标注）
- [ ] React Flow 分支图页（懒加载）：节点点击 → 跳到对应句开始回放；已选路径高亮
- [ ] 全文检索：本地对已导入剧本建立倒排索引（IndexedDB），句级命中 → 点击从该句播放
- **交付物**：任一篇剧情的分支图 + 全文搜索可用

### Phase 4 · 打磨与交付
- [ ] PWA 离线完善（数据缓存策略、离线可用性验证）
- [ ] 设置页完善：播放速度、字号、主题微调、数据源切换/多源管理
- [ ] 无游戏素材时的优雅降级终检（氛围色背景 + 排版规则）
- [ ] 部署：纯静态产物（Vercel / Cloudflare Pages / GitHub Pages 任选，serverless 兼容）
- [ ] 构建校验：`tsc --strict` 零错误、ESLint 零错误、Lighthouse 基本分
- **交付物**：可部署的正式版 v0.1 + 部署文档

---

## 6. 潜在风险与应对

| # | 风险 | 影响 | 应对 |
|---|---|---|---|
| 1 | **指令语义不全**：70 种指令中低频指令（`IfUnlock`、`CheckBE`、`SetPPGlobal` 等）参数含义靠推测 | 个别剧情播放行为不符游戏 | ① 语义表逐条标注"已验证/推测/未知"三档；② 引擎对未知指令一律安全跳过 + 控制台日志；③ 参考上级目录反编译源码（`decompiled_full/`）核对；④ 你提供游戏内行为描述时优先按描述实现 |
| 2 | **素材依赖人**：截图/字体/图不齐则视觉还原无从落地 | 阻塞 Phase 0 视觉部分 | Phase 0 的数据层/骨架先行，视觉 token 分批合入；素材到位前用占位 token + 灰度样式，不做"近似自创" |
| 3 | **File System Access API 兼容性**（Firefox/Safari 不支持） | 本地导入体验打折 | 三级降级：目录授权 → zip 上传 → 单/多文件选择；远程 URL 全平台可用 |
| 4 | **远程数据源 CORS** | 用户自建源可能无法跨域 | 文档给出支持的托管方式（GitHub Pages/支持 CORS 的对象存储）；提供 `scripts/` 下的数据包生成 CLI 降低自建门槛 |
| 5 | **大数据量性能**：596 篇全量导入时索引构建慢、内存压力 | 首次导入体验差 | 按需懒加载篇目（只载 index，单篇进入时才取）；索引构建放 Web Worker；IndexedDB 持久化后二次秒开 |
| 6 | **React Flow 移动端体验** + 包体积 | 分支图在手机上难用 | 路由级懒加载，不影响主功能；分支图设计桌面优先，移动端提供简化的线性列表模式 |
| 7 | **schema 演进**：数据包格式会变（CBT2 数据、多语言、后续字段） | 老数据包打不开 | `schemaVersion` 版本化 + zod 迁移管道；宽松解析：多余字段忽略、缺失字段给默认值并警告 |
| 8 | **版权合规** | 粉丝工具风险 | 仓库不含任何游戏资产与文本；明确免责声明；数据包规范文档提示用户自行负责 |
| 9 | **打字机与富文本混排**（`<size>`、`==W==` 停顿、震屏 `SetTalkShake`） | 还原细节复杂 | 富文本先解析为 AST 再驱动打字机；未覆盖标记先纯文本展示，逐版本补齐 |

---

## 7. 需要你现在/稍后提供的东西

**Phase 0 开工前（阻塞视觉部分）**：
1. 游戏原始 UI 截图：主菜单、剧情播放界面（含选项）、章节选单、**手机 Heartlink 界面**（会话列表 + 聊天页 + 选项样式）
2. 游戏字体（文件，或告知字体名）

**不阻塞，但有了更好**：
3. 背景/立绘/头像/BGM 素材包（资源映射表格式我来定，随 `docs/data-package.md` 给出）
4. UI 图标素材

---

## 8. 验收标准（每个 Phase 的"完成"定义）

- 所有阶段：`npm run build`（含 `tsc --strict`）+ `npm run lint` 零错误；每个功能模块有独立 commit
- Phase 1：导入本地数据 → 完整阅读一篇含分支的主线 → 做出选择 → 回放另一选择
- Phase 2：从角色剧情进入 Heartlink → 逐条播放短信 → 选短信内选项 → 回放
- Phase 3：打开任一篇分支图 → 点击节点跳转回放；搜索关键词命中任意句并可跳转
- Phase 4：断网刷新后应用仍可进入并阅读已缓存数据

---

*以上计划确认后，我将从 Phase 0 开始实施。若有任何调整意见（阶段顺序、技术选型、数据接口设计），请直接指出。*
