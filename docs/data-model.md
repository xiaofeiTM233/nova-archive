# 星塔旅人 粉丝工具 · 数据模型与数据包规范（v2 设计稿）

> 状态：待确认。确认后作为「剧情数据库」构建依据。
> 设计依据：原始 Lua（`AvgCmdDefine` 指令 schema + `avgcharacter` 说话人注册表 + `data/language/zh_cn` 文本表 + `data/bin` protobuf 数值表）
> 与参考项目：`419bw/stellasora-archive`（9 大类 623 篇、分支拓扑、PageDoc 编译管线）、`stella-sora/heartlibrary`（按角色组织的短信数据）

---

## 0. 设计总则

1. **无损优先**：游戏原始命令流 `{cmd, param}` 原样保留，不做有损烘制。任何"阅读视图"都是运行时派生。
2. **语义靠字典而非猜测**：随包附带「命令 schema 字典」（由 `AvgCmdDefine` 转出），UI 才能按位置读懂每个参数的含义，而不是硬编码下标。
3. **内容与软件彻底解耦**：软件不内置任何游戏文本/角色/目录；连「指令字典」「文字表」都由数据包提供。
4. **多维度可扩展**：目录不止主线，还涵盖角色剧情/活动/秘闻/故事集/NPC 羁绊/序章/战斗气泡/委托对话/短信；并预留图鉴类（CG、秘纹唱片、词典、成就、怪物…）。
5. **多语言从第一天预留**：所有可展示文本按 `locale` 键控，当前只填 `zh-CN`。
6. **资源用不透明 ID**：剧本引用的背景/BGM/立绘/语音/表情均以 ID 存储，配一张可插拔 `assetMap`，有资源则渲染，无资源优雅降级。
7. **宽松解析 + 版本演进**：`schemaVersion` 版本化；参数按序号取值、允许尾部多余槽位（实测存在预留位）；未知指令/字段安全忽略并记录诊断。

---

## 1. 参考项目分析（我们对齐什么）

### 1.1 stellasora-archive（剧情档案，静态站点）

**内容维度（9 大类，共 623 篇）**：
| 分类 | 篇数 | 组织方式 |
|---|---|---|
| 主线剧情 | 194 | 章节 → 话/幕；全线拓扑、分支抉择、终局推演 |
| 角色个人剧情 | 120 | 好感等级逐级解锁 |
| 活动剧情 | 105 | 活动「期」→「阶段」 |
| 秘闻 | 24 | 秘闻剧本 + 官方散文 |
| 故事集支线 | 53 | 主题故事集 / 日常侧写 |
| 星塔 NPC 好感 | 8 | NPC 羁绊 |
| 序章 | 2 | 《最初的起点》 |
| 存目战斗气泡 | 6 | 战场实时气泡对白 |
| 委托对话 | 111 | 按「结算演出类型」分类 |

**工程做法借鉴**：
- 编译管线 `lua → 命令IR → 语义passes → PageDoc → render_md/render_html`：**中间表示（IR）** 是双端渲染的关键。我们前端对应物是「派生语义层 `DerivedLine[]`」，供阅读器 / 短信 / 分支图 / 检索共用。
- `graph_layout` 为纯函数 DAG 分层布局；`_diagnostics.json` 登记上游异常与兜底——我们也做**导入诊断报告**。
- `search.json` 离线检索索引内嵌——我们做**本地检索索引**。
- 设计令牌集中管理（`site_css.py`）——我们用 Tailwind `@theme`。

**我们对齐且要超越的点**：
- ✅ 覆盖同样的 9 大类（可配置、由数据包声明，不写死）。
- ⭐ 额外做：**交互式阅读器**（打字机/回放/逐句 seek）、**分支拓扑可点击回放**、**Heartlink 手机还原**、**图鉴与档案**、**多数据包/远程源**、**PWA 离线**。

### 1.2 heartlibrary（Heartlink 短信模拟器）

**数据组织**（这是短信模型的关键参考）：
```
data/
├─ index.json                     # 角色索引
└─ {charId}_{name}/               # 如 103_琥珀
   ├─ chat_01.json                # 第 1 话
   └─ chat_02.json
```
- `index.json` 元素：`{ char_id, char_name, scripts:[{seq, filename, command_count}], signature, landmark }`
  - `signature`：角色手机个性签名（如琥珀「已读不回是犯罪」）
  - `landmark`：地标/找到她的地方（如「幸运绿洲号车顶」）
- `chat_XX.json`：数组 `{cmd, params}`（注意是 `params`），只用 5 种指令：
  - `SetGroupId [groupId]` —— 话题分组
  - `SetPhoneMsg [type, speakerId, content, "0", "", false, ""]`
  - `SetPhoneMsgChoiceBegin [idx, optA, optB, optC, "", "", "", chooserId]`
  - `SetPhoneMsgChoiceJumpTo [idx, branchNo]`
  - `SetPhoneMsgChoiceEnd [idx]` / `End []`
- `SetPhoneMsg.type`：**0 对方文本 / 1 本人文本 / 2 系统(推断) / 3 对方表情 / 4 本人表情**
- 正文占位符 `==PLAYER_NAME==`（玩家名，运行时替换）
- 玩家说话人 id `avg3_100`

> 结论：我们的 Heartlink 数据模型与之一致，但**统一参数键名为 `param`**（与主线剧本一致），并把 `signature/landmark` 并入 `Character` 档案。

---

## 2. 数据资产全景（决定纳入范围）

### 2.1 已提取（可直接转数据包）
- 剧本命令流：596 篇正式版 + 114 篇 CBT2（`arcx_out/lua_full/game/ui/avg/_cn/config/*.lua`）
- 本地化文本表：170 个（`unpacked/data/language/zh_cn/*.json`，扁平键 `表名.行.列 → 文本`）
- 说话人注册表：584 条（`avgcharacter.json`）
- 指令 schema：57 条（`tmp_avgcmddefine.lua`）+ 参数枚举（`tmp_paramoption.lua`）
- 气泡/语音：`bubbledata.json`(2.7MB)、`voreslen.json`(语音名→时长)、`bubbleoffset.json`
- 秘纹唱片附文、词典、成就、怪物、物品、命运卡、约会、好感度等**文本侧**均在 170 表内

### 2.2 未提取（需补充，标注优先级）
| 数据 | 位置 | 影响 | 优先级 |
|---|---|---|---|
| 369 个 protobuf 数值表 | `unpacked/data/bin/*.bytes` | 战斗/技能/属性/掉落等数值页面 | P2（本工具弱需要） |
| 剧情桥接表 `story.bytes`/`storychapter.bytes`/`storycondition.bytes` | `unpacked/data/bin/` | 篇目 → 章节 → 出现条件的精确映射 | **P1**（目录树更准） |
| `chat.bytes` | `unpacked/data/bin/` | 手机联系人/会话配置 | P1（Heartlink 增强） |
| 资源二进制（UnityFS/音频/视频/字幕） | **游戏安装目录**，不在工作区 | 立绘/背景/语音展示 | P1（用户提供） |

### 2.3 本工具的数据范围取舍
- **必做（P0）**：剧本命令流 + 指令字典 + 目录树 + 说话人/角色 + Heartlink + 文本表（UI 文案/章节名/角色名）。
- **做（P1）**：秘纹唱片（散文）、剧情词典、CG 图鉴、好感等级、约会分支、成就/称号（文本可读部分）。
- **暂缓（P2）**：战斗数值类表（属性/技能/AI/掉落）、需要完整资源二进制的演出复现。

---

## 3. 数据包物理结构

一个「数据包」= 一个可直接托管在任意静态托管（GitHub Pages / Cloudflare Pages / OSS）的目录，或用户本地文件夹 / zip。

```
stella-data-package/
├─ manifest.json                     # ① 数据包自描述与清单（唯一入口）
├─ catalog/
│  └─ collections.json               # ② 内容目录树（9 大类 → 分组 → 篇目）
├─ stories/
│  ├─ index.json                     # 篇目 → 文件映射（按需懒加载）
│  └─ {storyId}.json                 # 单篇命令流（无损）
├─ heartlink/
│  ├─ index.json                     # 角色 → 各话索引 + 签名/地标
│  └─ {charId}/chat_{seq}.json       # 单话短信命令流
├─ schema/
│  ├─ commands.json                  # ③ 指令 schema 字典（由 AvgCmdDefine 转出）
│  └─ option-sets.json               # 参数枚举集
├─ characters/
│  └─ characters.json                # ④ 角色实体（身份/皮肤/档案/立绘/好感）
├─ catalogs/
│  ├─ cg.json      ├─ disc.json      # ⑤ 图鉴类（通用 CatalogEntity[]）
│  ├─ dictionary.json ├─ achievement.json
│  ├─ monster.json  └─ ...
├─ text/
│  └─ zh-CN/
│     ├─ uitext.json                 # ⑥ 界面/系统文案
│     ├─ chapters.json               # 章节名/时代
│     └─ ...
├─ assets/
│  └─ asset-map.json                 # ⑦ 资源 id → URL/路径（可选，用户自备）
├─ search/
│  └─ index.json                     # ⑧ 离线检索索引（可选，可前端现建）
└─ diagnostics.json                  # ⑨ 生成期诊断/异常登记（可选）
```

> 软件只需读到 `manifest.json`，其余按 `manifest.paths` 按需加载。

---

## 4. 核心 TypeScript 类型设计

> 以下为契约草案；实现阶段会配 zod schema 做运行时校验与友好报错。

### 4.1 数据包清单

```ts
/** manifest.json —— 数据包唯一入口 */
export interface DataPackageManifest {
  schemaVersion: 2;                 // 数据包格式版本（软件据此迁移）
  packageId: string;                // "stellasora-official-cn"
  name: string;                     // "星塔旅人 剧情存档"
  version: string;                  // "2026.10.09"
  gameVersion?: string;             // 对应游戏版本/客户端
  generatedAt?: string;             // ISO 时间
  defaultLocale: Locale;            // "zh-CN"
  locales: Locale[];
  capabilities: PackageCapabilities;
  /** 各资源清单相对路径；缺省表示该能力不存在 */
  paths: {
    collections: string;            // catalog/collections.json
    storyIndex: string;             // stories/index.json
    storiesDir: string;             // stories/
    commandSchema?: string;         // schema/commands.json
    optionSets?: string;            // schema/option-sets.json
    characters?: string;            // characters/characters.json
    heartlinkIndex?: string;        // heartlink/index.json
    heartlinkDir?: string;          // heartlink/
    catalogs?: string[];            // catalogs/*.json
    textDir?: string;               // text/
    assetMap?: string;              // assets/asset-map.json
    searchIndex?: string;           // search/index.json
  };
  attribution?: {                   // 来源与免责（版权合规）
    sourceName?: string;
    sourceUrl?: string;
    license?: string;
    notice?: string;
  };
}

export type Locale = 'zh-CN' | (string & {});

export interface PackageCapabilities {
  stories: boolean;
  heartlink: boolean;
  characters: boolean;
  catalogs: boolean;
  commandSchema: boolean;           // 有则可解析参数语义，无则仅按原始命令流渲染
  assets: boolean;
  search: boolean;
  branches: boolean;                // 是否带预计算分支图
}
```

### 4.2 内容目录树（9 大类）

```ts
/** catalog/collections.json */
export type Collections = Collection[];

export type CollectionKind =
  | 'mainline'        // 主线（含特别篇）
  | 'character'       // 角色个人剧情（好感等级解锁）
  | 'activity'        // 活动剧情（期 → 阶段）
  | 'secret'          // 秘闻（附官方散文）
  | 'sidestory'       // 故事集支线
  | 'npc-bond'        // 星塔 NPC 好感羁绊
  | 'prologue'        // 序章
  | 'battle-bubble'   // 存目战斗气泡
  | 'commission'      // 委托对话（按结算演出类型）
  | 'heartlink';      // 短信（可来自 heartlink/ 而非 stories/）

export interface Collection {
  id: string;
  kind: CollectionKind;
  title: string;                    // "主线剧情"
  description?: string;             // 卡片说明文案（来自数据包，不写死）
  order: number;
  grouping: GroupingKind;           // 分组维度
  groups: ContentGroup[];
  storyCount: number;               // 篇数（首页展示）
}

/** 分组维度：决定二级导航怎么排 */
export type GroupingKind =
  | 'chapter'          // 章节（主线/特别篇）
  | 'affinity'         // 好感等级
  | 'activity-period'  // 活动期 → 阶段
  | 'settlement-type'  // 结算演出类型
  | 'storyset'         // 故事集/集-话
  | 'flat';            // 扁平列表

export interface ContentGroup {
  id: string;                       // "ch01" / "act_10" / "affinity_3"
  title: string;                    // "第一章 没有记忆的生物"
  subtitle?: string;                // 章节副标题
  era?: string;                     // "星塔历996年"（storychapter 的第 3 字段）
  order: number;
  stages?: ContentGroup[];          // 活动「期 → 阶段」的三级分组（可空）
  stories: StoryRef[];
}

/** 篇目引用（轻量，正文按需加载） */
export interface StoryRef {
  id: string;                       // "stm01_01" / "PM10301" / "stev_02_03"
  title: string;
  summary?: string;
  orderLabel?: string;              // "01" / "幕间" / "终局"
  file: string;                     // "stories/stm01_01.json"（相对 storiesDir）
  category: StoryCategory;
  entry?: StoryEntryKind;           // 进入方式提示
  tags?: string[];
  characterId?: string;             // 角色剧情归属
  chapterId?: string;
  episodeId?: string;               // SetIntro param[0]，如 ep_mainline_001
  jumpTargets?: string[];           // 跨篇跳转（JUMP_AVG_ID）
  hasBranch?: boolean;
  commandCount?: number;
}

export type StoryCategory =
  | 'mainline' | 'special' | 'character' | 'cg' | 'bubble'
  | 'event' | 'dating' | 'secret' | 'sidestory' | 'npc-bond'
  | 'prologue' | 'battle-bubble' | 'commission';

/** 内容的主要呈现形态（决定用哪个视图播放） */
export type StoryEntryKind =
  | 'avg'        // 标准 AVG 对话（阅读器）
  | 'phone'      // 手机短信（Heartlink）
  | 'bubble'     // 气泡小剧场
  | 'battle'     // 战斗气泡
  | 'caption'    // 字幕/旁白为主
  | 'mixed';     // 混合
```

### 4.3 剧本命令流（无损） + 指令 schema 字典

```ts
/** stories/{id}.json —— 单篇剧本，无损命令流 */
export interface Story {
  id: string;
  title: string;
  summary: string;
  category: StoryCategory;
  locale: Locale;
  entry: StoryEntryKind;
  commands: StoryCommand[];
  /** 生成期提炼的索引信息（可选，便于免扫全量命令） */
  meta?: StoryMeta;
}

export type StoryParam = string | number | boolean | null;

/** 与原始 Lua 一一对应；允许尾部多余槽位（实测存在预留位） */
export interface StoryCommand {
  cmd: string;
  param: StoryParam[];
}

export interface StoryMeta {
  episodeId?: string;
  characters?: string[];              // 出场说话人 id
  sceneHeadings?: SceneHeading[];
  jumpTargets?: string[];
  bgm?: string[];
  backgrounds?: string[];
  voiceCount?: number;
  choiceGroups?: string[];
}

export interface SceneHeading {
  time: string;                       // "10:00"
  month: string;                      // "花月"
  date: string;                       // "26日"
  place: string;                      // "埃摩灰城区"
  subPlace?: string;                  // "心相商店前"
}
```

```ts
/** schema/commands.json —— 由 AvgCmdDefine 转出的指令字典 */
export interface CommandSchemaSet {
  commands: CommandSchema[];
}

export interface CommandSchema {
  cmd: string;                        // "SetBg"
  name: string;                       // 中文名 "切换背景"
  category: CommandCategory;          // 分类
  allow: ConfigType[];                // 适用的演出场景
  preview?: boolean;
  params: CommandParamSchema[];
}

export type CommandCategory =
  | 'stage' | 'character' | 'talk' | 'phone'
  | 'bubble' | 'choice' | 'audio' | 'etc';

/** 演出场景类型（ConfigType） */
export type ConfigType =
  | 'ST'   // 全屏演出
  | 'BB'   // 气泡 AVG
  | 'BT'   // 战内演出
  | 'CG'   // 个人剧情
  | 'PM'   // 手机消息
  | 'GD'   // 引导演出
  | 'DP';  // 派遣演出

export interface CommandParamSchema {
  index: number;
  type: 'num' | 'str' | 'bol';
  default: StoryParam;
  input: ParamInput;
  optionSet?: string;                 // 指向 option-sets.json 里的集合名
  label?: string;                     // 参数中文标签，如 "新图名字"
}

export type ParamInput =
  | 'ddIdx'      // 数字下拉（枚举）
  | 'ddVal'      // 字符串下拉（预设）
  | 'iptStr'     // 字符串输入
  | 'iptNum'     // 数字输入
  | 'idChar'     // 角色 id
  | 'idContact'  // 联系人 id
  | 'idRes';     // 资源名

/** schema/option-sets.json —— 参数枚举集（节选示例，全量随包） */
export interface CommandOptionSets {
  [optionSet: string]: string[];
}
// Stages: ["主舞台","左半屏","右半屏","左端","右端","上端","下端"]
// TalkType: ["角色说","主角说","主角想","底部字幕","单人左","单人右","双人左","双人右","居中字幕","CG对话","全屏字幕","L2D对话"]
// MsgType: ["收到消息","直接回复消息","选项回复消息","收到 图片/表情","回复 图片/表情","系统消息"]
// ...
```

### 4.4 派生语义层（运行时，供各视图共用）

> 由「命令流 + 指令字典 + 角色表」派生，**不落盘**（可选预计算缓存）。这是阅读器/短信/分支图/检索的共同中间表示。

```ts
/** 富文本：解析 ==RT==(换行) ==W==(停顿) <size=N> 等标记 */
export type RichText = RichTextNode[];
export type RichTextNode =
  | { type: 'text'; value: string }
  | { type: 'placeholder'; key: 'PLAYER_NAME' }            // ==PLAYER_NAME==
  | { type: 'lineBreak' }                                   // ==RT==
  | { type: 'pause' }                                       // ==W==
  | { type: 'size'; value: number; children: RichText };    // <size=47>

/** 一行/一个可读单元 */
export type DerivedLine =
  | { kind: 'intro'; episodeId?: string; episode: string; title: string; summary: RichText; icon?: string }
  | { kind: 'sceneHeading'; heading: SceneHeading }
  | { kind: 'talk'; talkType: TalkType; speakerId: string; speakerName: string; text: RichText; voice?: string; portraitCue?: PortraitCue }
  | { kind: 'mainRoleTalk'; speakerId: string; text: RichText; headAnim?: string; emoji?: string }
  | { kind: 'bubble'; speakerId: string; speakerName: string; text: RichText; side: 'L' | 'R'; voice?: string; groupId?: string }
  | { kind: 'phoneMsg'; msgType: PhoneMsgType; speakerId: string; speakerName: string; text: RichText; emojiRef?: string; voice?: string }
  | { kind: 'phoneThinking'; speakerId?: string; text: RichText }
  | { kind: 'caption'; text: RichText }                     // 底部/全屏字幕
  | { kind: 'choice'; group: ChoiceGroup }
  | { kind: 'film'; on: boolean }                           // 电影模式
  | { kind: 'command'; raw: StoryCommand }                  // 其他演出指令（背景/BGM/特效…）
  ;
```

```ts
export type TalkType =
  | 'character' | 'mainRole' | 'mainRoleThink' | 'bottomCaption'
  | 'singleLeft' | 'singleRight' | 'doubleLeft' | 'doubleRight'
  | 'centerCaption' | 'cg' | 'fullCaption' | 'l2d';

export type PhoneMsgType = 'recv' | 'send' | 'sendChoice' | 'recvEmoji' | 'sendEmoji' | 'system';

/** 四套选项统一抽象 */
export interface ChoiceGroup {
  kind: 'normal' | 'major' | 'personality' | 'phone';
  groupId: string;
  /** 选项（2~4 项）；major 每项可带图标/标题/描述/解锁条件 */
  options: ChoiceOption[];
  presentation?: {                          // 展示差异
    mask?: boolean;
    side?: 'center' | 'left' | 'right';
    role?: 'none' | 'mainRole';
  };
  /** 分支落点：选项序号 → 命令下标（由 JumpTo 分析得到） */
  branches?: Record<number, number>;
}

export interface ChoiceOption {
  index: number;
  text: string;
  visible?: 'always' | 'afterLast' | 'afterAll';
  icon?: string;                            // major
  title?: string;                           // major
  description?: string;                     // major
  unlockConditionId?: string;
  evidenceId?: string;
  disabled?: boolean;
  personality?: 'intuition' | 'analysis' | 'chaos';  // personality 三选项
}
```

```ts
/** 分支图（DAG）：由命令流静态分析得到，供可视化与"回放任意选择" */
export interface BranchGraph {
  storyId: string;
  entry: number;                            // 起始命令下标
  nodes: BranchNode[];
  edges: BranchEdge[];
}

export interface BranchNode {
  id: string;                               // 通常 "cmd:{index}"
  index: number;                            // 命令下标
  kind: 'entry' | 'line' | 'choice' | 'jumpTarget' | 'exit';
  label?: string;                           // 台词摘要/选项文案
  speakerId?: string;
  groupId?: string;
}

export interface BranchEdge {
  from: string;
  to: string;
  label?: string;                           // 选项文案
  choiceIndex?: number;
  kind: 'fallthrough' | 'choice' | 'rollover' | 'jump';  // 含跨篇 jump
  toStoryId?: string;                       // 跨篇跳转目标
}
```

### 4.5 角色实体

```ts
/** characters/characters.json */
export interface CharactersDoc {
  characters: Character[];
  speakers: SpeakerRegistry;                // 说话人键 → 显示信息
}

/** 说话人注册表（avgcharacter 584 条；剧本 avg1_* / avg3_* 的显示名权威来源） */
export interface SpeakerRegistry {
  [speakerId: string]: SpeakerInfo;         // "avg1_103"
}
export interface SpeakerInfo {
  id: string;                               // "avg1_103"
  name: string;                             // "琥珀"
  nameColor?: string;                       // name_bg_color，名牌底色 "#99d2d9"
  reuse?: string;                           // 复用另一 id 的立绘（如 avg1_133）
  suffix?: string;                          // NPC 通用后缀（"玩家"/"百姓"）
  isMainRole?: boolean;                     // avg3_100 = 主角
  version?: string;
}

export interface Character {
  id: string;                               // "103"
  speakerIds: string[];                     // ["avg1_103"]
  name: string;                             // "琥珀"
  fullName?: string;
  isPlayable: boolean;
  nameColor?: string;
  rarity?: number;
  element?: string;                         // 属性
  role?: string;                            // 职业/定位
  weapon?: string;
  tags?: string[];                          // charactertag
  birthday?: string;
  affiliation?: string;                     // 所属
  personality?: string[];                   // 性格（storyrolepersonality 等）
  portrait?: CharacterPortrait;
  skins?: CharacterSkin[];
  affinity?: AffinityInfo[];                // 好感等级 → 解锁剧情
  archive?: CharacterArchive;               // 档案（baseinfo/content/voice）
  cgIds?: string[];                         // 关联 CG
  heartlink?: HeartlinkProfile;             // 手机档案（签名/地标）
  stories?: string[];                       // 关联篇目 id（角色个人剧情/CG/约会）
}

export interface CharacterPortrait {
  defaultPose?: string;                     // 默认姿势资源 id
  emojiSet?: string;                        // 表情集资源引用
  avatarRef?: string;                       // 头像资源 id
}

export interface CharacterSkin {
  id: string;
  name: string;                             // "琥珀-基础形象"
  description?: string;
  portraitRef?: string;
}

export interface AffinityInfo {
  level: number;
  name: string;                             // "萍水相逢" … "亲密无间"
  stories?: string[];                       // 该等级解锁的剧情 id
}

export interface CharacterArchive {
  baseInfo?: Record<string, string>;        // 姓名/生日/所属/武器/薪资…
  sections?: { title: string; body: string }[];  // "成为旅人的理由/简历摘录/同行评议…"
  voiceTitles?: { id: string; title: string }[]; // 语音条目标题（"打招呼1"…）
}
```

### 4.6 Heartlink 数据模型（与 heartlibrary 对齐并统一键名）

```ts
/** heartlink/index.json —— 角色 → 各话索引 */
export interface HeartlinkIndex {
  characters: HeartlinkCharacterEntry[];
}

export interface HeartlinkCharacterEntry {
  characterId: string;                      // "103"
  characterName: string;                    // "琥珀"
  signature: string;                        // 个性签名（如 "已读不回是犯罪"）
  landmark: string;                         // 地标（如 "幸运绿洲号车顶"）
  speakerId: string;                        // "avg1_103"
  avatarRef?: string;                       // 头像资源 id
  chapters: HeartlinkChapterRef[];
}

export interface HeartlinkChapterRef {
  seq: string;                              // "01"
  title?: string;                           // 话标题（若有）
  file: string;                             // "heartlink/103/chat_01.json"
  commandCount: number;
}

/** heartlink/{charId}/chat_{seq}.json —— 单话命令流（键名统一为 param） */
export interface HeartlinkChat {
  characterId: string;
  seq: string;
  title?: string;
  commands: HeartlinkCommand[];
}

export type HeartlinkCommand =
  | { cmd: 'SetGroupId'; param: [string] }
  | { cmd: 'SetPhoneMsg'; param: [0 | 1 | 2 | 3 | 4, string, string, string, string, boolean, string] }
  | { cmd: 'SetPhoneMsgChoiceBegin'; param: [string, string, string, string, string, string, string, string] }
  | { cmd: 'SetPhoneMsgChoiceJumpTo'; param: [string, string] }
  | { cmd: 'SetPhoneMsgChoiceEnd'; param: [string] }
  | { cmd: 'End'; param: [] }
  | { cmd: string; param: StoryParam[] };   // 兜底
```

> 说明：`SetPhoneMsg.type` 语义 = `0` 对方文本 / `1` 本人文本 / `2` 系统 / `3` 对方表情 / `4` 本人表情；正文含 `==PLAYER_NAME==` 占位符。

### 4.7 图鉴 / 档案（通用可扩展实体）

```ts
/** catalogs/{type}.json */
export interface CatalogDoc {
  type: CatalogType;
  title: string;
  entities: CatalogEntity[];
}

export type CatalogType =
  | 'cg'             // CG 图鉴
  | 'disc'           // 秘纹唱片（曲 + 散文附文）
  | 'dictionary'     // 世界观词典
  | 'achievement'    // 成就
  | 'honor'          // 称号
  | 'monster'        // 怪物图鉴
  | 'item'           // 物品
  | 'fatecard'       // 命运卡
  | 'dating'         // 约会
  | 'affinity-lv';   // 好感等级

export interface CatalogEntity {
  type: CatalogType;
  id: string;
  title: string;
  subtitle?: string;
  body?: string;                            // 正文（散文/词条，markdown 或纯文本）
  tags?: string[];
  iconRef?: string;                         // 资源 id
  imageRefs?: string[];
  relations?: { type: string; ids: string[] }[];  // 关联角色/剧情/唱片…
  meta?: Record<string, unknown>;           // 数值类元信息
}
```

### 4.8 文本表与本地化

```ts
/** text/{locale}/uitext.json —— 扁平键值（沿用游戏格式，便于直接转出） */
export interface TextTable {
  locale: Locale;
  /** "表名.行.列": "文本"，如 "UIText.AVG_SkipTip.1": "跳过" */
  entries: Record<string, string>;
}
```

- 软件 UI 自带一份**简中界面文案**（属软件资产，非游戏内容），其余（章节名/角色名/系统提示）优先从数据包取，取不到回退自带。

### 4.9 资源映射

```ts
/** assets/asset-map.json —— 资源 id → URL/路径（可选，用户自备） */
export interface AssetMap {
  [assetRef: string]: AssetEntry;
}
export interface AssetEntry {
  url: string;                              // 相对数据包或绝对 URL
  kind?: 'image' | 'audio' | 'video' | 'live2d' | 'font' | 'other';
  meta?: Record<string, unknown>;
}
```

资源引用类型（剧本中出现的 id）：
- 背景/前景/立绘：`BgCgFgResName`（如 `story_main_01_004`、`BG_Black`）
- 特效/转场图：`BgEffectResName`、`FxNames`、`TransKeys`
- 音频：BGM（如 `m13`）、音效、语音（如 `vo_BBm00_01_001`）
- 表情/图片：`PicEmoji`（如 `emoji_flower_c`）
- 角色姿势/脸：`CharPose_0`、`charFace`（如 `002`）、`CharEmoji`

### 4.10 数据源统一接口（本地 / 远程）

```ts
export interface DataSource {
  readonly kind: 'remote' | 'local';
  readonly id: string;
  readonly name: string;
  getManifest(): Promise<DataPackageManifest>;
  getCollections(): Promise<Collection[]>;
  getStoryIndex(): Promise<StoryRef[]>;
  getStory(ref: StoryRef | string): Promise<Story>;
  getCommandSchema?(): Promise<CommandSchemaSet>;
  getOptionSets?(): Promise<CommandOptionSets>;
  getCharacters?(): Promise<CharactersDoc>;
  getHeartlinkIndex?(): Promise<HeartlinkIndex>;
  getHeartlinkChat(charId: string, seq: string): Promise<HeartlinkChat>;
  getCatalog?(type: CatalogType): Promise<CatalogDoc>;
  getTextTable?(locale: Locale, name: string): Promise<TextTable>;
  getAssetUrl?(ref: string): Promise<string | null>;
}
```

### 4.11 诊断（导入健壮性）

```ts
/** 导入/解析过程中发现的问题，向用户透明呈现 */
export interface Diagnostic {
  level: 'info' | 'warn' | 'error';
  code: string;                             // "UNKNOWN_COMMAND" / "PARAM_MISSING"
  message: string;
  storyId?: string;
  cmd?: string;
  commandIndex?: number;
}
```

---

## 5. 数据生成管线建议（供你构建数据库）

```mermaid
flowchart LR
  A[lua.arcx 解出的 AVG lua] --> B[命令流 JSON 无损保持]
  A2[data/bin protobuf] --> A2a[DataBinConvert → JSON]
  A3[data/language/zh_cn] --> C[文本表]
  A4[avgcharacter.lua] --> D[说话人注册表]
  A5[tmp_avgcmddefine.lua] --> E[指令 schema 字典]
  B --> F[篇目索引 + 分类归组]
  C --> G[章节名/角色名/UI文案]
  D --> H[角色实体]
  E --> I[schema/commands.json]
  A2a --> J[章节/条件桥接表]
  F & G & H & I & J --> K[组装数据包]
  K --> L[诊断校验 + manifest 生成]
```

**建议脚本（放数据侧，不放软件仓库）**：
1. `build-stories.mjs`：扫描剧本 lua/JSON → 生成 `stories/*.json` + `stories/index.json`（含 `SetIntro` 提炼的 title/summary/episodeId、`JUMP_AVG_ID` 跨篇目标、`SceneHeading` 汇总）。
2. `build-command-schema.mjs`：解析 `AvgCmdDefine`/`paramoption` → `schema/commands.json` + `option-sets.json`（含十进制转义字节 → 中文还原）。
3. `build-characters.mjs`：合并 `avgcharacter` + `character`/`characterskin`/`characterarchive*`/`affinity*` → `characters/characters.json`。
4. `build-collections.mjs`：按 9 大类归组（文件名前缀 + `story/chapter/storyset*` 表 + `story.bytes` 桥接）→ `catalog/collections.json`。
5. `build-heartlink.mjs`：把 `pm*` 中的 `SetPhoneMsg*` 段落抽取为 `heartlink/*` + `index.json`（对齐 heartlibrary 结构）。
6. `build-catalogs.mjs`：`discip`/`dictionaryentry`/`achievement`/`monstermanual`/`charactercg`… → `catalogs/*.json`。
7. `build-manifest.mjs`：汇总能力与路径 → `manifest.json` + `diagnostics.json`。

> 这些脚本可作为**独立小工具**交付（`scripts/`），也可由你在自己的数据仓库实现——软件侧只认 `manifest.json` 契约。

---

## 6. 与原始数据的映射对照（关键）

| 原始来源 | 数据包文件 | 备注 |
|---|---|---|
| `arcx_out/lua_full/game/ui/avg/_cn/config/{id}.lua` | `stories/{id}.json` | `{cmd,param}` 无损；参数键名统一 `param` |
| `tmp_avgcmddefine.lua` | `schema/commands.json` | 转义字节 → 中文 |
| `tmp_paramoption.lua` | `schema/option-sets.json` | 同上 |
| `avgcharacter.json` | `characters/characters.json#speakers` | 说话人显示名/名牌色/reuse |
| `data/language/zh_cn/*.json` | `text/zh-CN/*.json` | 扁平键原样搬运 |
| `story.json` / `storychapter.json` / `storyset*` | `catalog/collections.json` | 章节/话/集标题 |
| `character.json` / `characterskin` / `characterarchive*` | `characters/characters.json` | 角色实体 |
| `pm*/chat 提取` | `heartlink/*` | 对齐 heartlibrary |
| `discip`/`dictionaryentry`/`achievement`/`monstermanual`/… | `catalogs/*.json` | 通用实体 |
| 游戏安装目录资源 | `assets/asset-map.json` | 用户自备，id 不透明 |

---

## 7. 待你确认的关键决策

1. **数据包是否随包附带「指令 schema 字典」**（推荐是，否则前端无法读懂参数语义）。
   - 若否，软件需内置一份字典（但这违背"软件不含游戏内容"，需要你拍板例外）。
2. **Heartlink 数据是否复用 `pm*` 剧情的 `SetPhoneMsg` 段落自动抽取**，还是单独维护（heartlibrary 是单独维护的）。
3. **图鉴类（秘纹/词典/CG/成就/怪物…）是否纳入 v1**，还是放到后续阶段。
4. **数值类 protobuf 表（369 个）是否需要**（本工具定位偏剧情阅读，倾向暂不纳入）。
5. **是否要支持 CBT2 旧版剧本**（114 篇）与正式版并存切换。
