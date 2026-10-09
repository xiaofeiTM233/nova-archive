# 星塔旅人 粉丝工具 · 数据模型与数据包规范（v3 定稿）

> 状态：按你确认的四点收敛完毕（schema 非数据 / Heartlink=pm / 只做剧情 / 不涉及 CBT2）。
> 设计依据：原始 Lua（`AvgCmdDefine` 指令 schema、`AvgContacts` 手机联系人、`avgcharacter` 说话人注册表、`data/language/zh_cn` 文本表）
> 参考项目：`419bw/stellasora-archive`（9 大类、分支拓扑、编译管线 IR 思想）、`stella-sora/heartlibrary`（pm 的手机视图）

---

## 0. 设计总则

1. **无损优先**：游戏原始命令流 `{cmd, param}` 原样保留，阅读视图一律运行时派生。
2. **语义靠字典**：随包附带「指令 schema 字典」（由 `AvgCmdDefine` 转出），UI 按位置读懂每个参数，而非硬编码下标。
   > 注：schema 是**结构定义、不是游戏内容数据**，因此随包携带合规且必要。
3. **内容与软件彻底解耦**：软件不内置任何游戏文本/角色/目录/联系人；连指令字典与文字表都由数据包提供。
4. **只做剧情相关**：范围 = 一切含文本的剧情（主线/特别篇/角色个人/活动/秘闻/故事集/NPC 羁绊/序章/战斗气泡/委托对话）+ 其必需的展示元数据（说话人、联系人、章节名、资源映射）。**不做**图鉴/数值/养成类（CG 图鉴、秘纹唱片、词典、成就、怪物、物品、命运卡、好感奖励等）。
5. **Heartlink 是 pm 的一种播放形态，不是独立数据集**：`pm*` 剧本本身就是手机聊天命令流，Heartlink 视图直接消费它；手机 UI 的姓名/签名/地标/头像来自 `AvgContacts`。
6. **数据格式与数据来源解耦**：模型只描述「包长什么样」，不绑定任何具体版本（正式版 / CBT2 / 未来版本都只是不同的包）。
7. **多语言预留**：可展示文本按 `locale` 键控，当前只填 `zh-CN`。
8. **资源用不透明 ID**：背景/BGM/立绘/语音/表情存 ID，配可插拔 `assetMap`，有则渲染、无则优雅降级。
9. **宽松解析 + 版本演进**：`schemaVersion` 版本化；参数按序号取值、容忍尾部多余槽位；未知指令/字段安全忽略并记诊断。

---

## 1. 参考项目对齐

### 1.1 stellasora-archive（9 大类，共 623 篇）
| 分类（= 我们的 CollectionKind） | 篇数 | 组织方式（= GroupingKind） |
|---|---|---|
| 主线剧情 `mainline` | 194 | 章节 `chapter`（章节→话/幕） |
| 角色个人剧情 `character` | 120 | 好感等级 `affinity` |
| 活动剧情 `activity` | 105 | 活动期 → 阶段 `activity-period` |
| 秘闻 `secret` | 24 | 扁平/故事集 |
| 故事集支线 `sidestory` | 53 | 集 → 话 `storyset` |
| 星塔 NPC 好感 `npc-bond` | 8 | 扁平 |
| 序章 `prologue` | 2 | 扁平 |
| 存目战斗气泡 `battle-bubble` | 6 | 扁平 |
| 委托对话 `commission` | 111 | 结算演出类型 `settlement-type` |

**借鉴**：`lua→命令IR→语义passes→多端渲染` 的 IR 思想 → 我们的「派生层」；DAG 拓扑纯函数布局 → 分支图；诊断登记 → 导入诊断；检索索引内嵌 → 本地检索。
**超越**：交互式阅读器（打字机/回放/逐句 seek）、可点击回放的分支拓扑、Heartlink 手机还原、多数据源/远程源、PWA 离线。

### 1.2 heartlibrary（= pm 的手机视图）
- 其 `data/{charId}_{name}/chat_XX.json` 内容与本地 `剧本JSON/pm{char}{seq}.lua.json` **逐字段一致**（同为 `SetGroupId` + `SetPhoneMsg` + `SetPhoneMsgChoice*`）。
- 索引里的 `signature` / `landmark` 来自 **`AvgContacts.lua`**（见 §2.3）。
- `SetPhoneMsg.type`：`0` 对方文本 / `1` 本人文本 / `2` 系统 / `3` 对方表情 / `4` 本人表情。
- 占位符 `==PLAYER_NAME==`；玩家说话人 id `avg3_100`。

---

## 2. 原始数据事实（模型依据）

### 2.1 指令 schema（`tmp_avgcmddefine.lua` + `tmp_paramoption.lua`）
- **57 条指令**，每条含 `name`（中文名）、`category`（stage/character/talk/phone/bubble/choice/audio/etc）、`allow`（适用场景 ST/BB/BT/CG/PM/GD/DP）、逐参数 `{类型, 默认值, 输入类型, 选项集, 中文标签}`。
- 输入类型 `ParamInput`：`ddIdx`（数字下拉）/`ddVal`（字符串下拉）/`iptStr`/`iptNum`/`idChar`（角色）/`idContact`（联系人）/`idRes`（资源名）。
- 参数枚举由 `AvgCmdParamOptionDefine` 提供（Stages/Eases/TalkType/MsgType/ChoiceVisible…）。
- 实测 JSON 存在**尾部多余槽位**（如 `SetBubble` 定义 5 参、实存 8 值）→ 按序号取值 + 容忍扩展。

### 2.2 说话人注册表（`avgcharacter.json`，584 条）
`{ id:"avg1_103", name:"琥珀", name_bg_color:"#99d2d9", reuse:"avg1_133", surfix:"玩家" }`
—— 剧本 `avg1_*`/`avg3_*` 显示名与名牌底色的权威来源；`reuse` 表示立绘复用；`avg3_100` 为主角。

### 2.3 手机联系人（`AvgContacts.lua`）
```
{ icon="Icon/Head/head_10301_S", id=103,
  landmark={"幸运绿洲号车顶","","测试","",""},
  name={"琥珀","","コハク","",""},
  signature={"已读不回是犯罪","","测试","",""} }
```
- 一个数组，**每语言一槽位**（第 1 项为简中）；构建时归一化为 locale 映射。
- 既有角色联系人（id 103/107/…/160），也有**群聊**（id 999「工作永远做不完」/ 998「==PLAYER_NAME==」/ 997「绿洲小黑屋」/ 996「今天炸鸡半价」）。
- `SetPhone.param[2]`（`idContact`）即此表 id —— 短信会话与联系人的连接键。

### 2.4 剧情目录来源
`story.json`（话标题+概要+幕标签）、`storychapter.json`（章节名+副标题+时代）、`storysetchapter.json`/`storysetsection.json`（角色剧情「集→话」）、`storychaptertimestamp.json`（场景时间转场）。
> `pm*` 剧本自身 `title/summary` 为 `null`，标题必须由上述表补出。

---

## 3. 数据包物理结构

```
stella-data-package/
├─ manifest.json                  # ① 入口：版本 + 能力 + 路径
├─ catalog/
│  └─ collections.json            # ② 9 大类目录树
├─ stories/
│  ├─ index.json                  # 篇目 → 文件（按需懒加载）
│  └─ {storyId}.json              # 单篇命令流（无损）
├─ contacts.json                  # ③ 手机联系人/群聊（AvgContacts 归一化）
├─ schema/
│  ├─ commands.json               # ④ 指令 schema 字典（AvgCmdDefine）
│  └─ option-sets.json            # 参数枚举集
├─ characters/
│  └─ characters.json             # ⑤ 说话人注册表 + 精简角色展示信息
├─ text/
│  └─ zh-CN/
│     ├─ story.json               # 话标题/概要/幕标签
│     ├─ storychapter.json        # 章节名/副标题/时代
│     ├─ storysetchapter.json     # 角色剧情集/话
│     ├─ uitext.json              # 系统/UI 文案
│     └─ ...
├─ assets/
│  └─ asset-map.json              # ⑥ 资源 id → URL（可选，用户自备）
├─ search/
│  └─ index.json                  # ⑦ 离线检索索引（可选，可前端现建）
└─ diagnostics.json               # ⑧ 生成期诊断登记（可选）
```

> 软件只读 `manifest.json`，其余按 `manifest.paths` 按需加载。**没有独立 heartlink 目录**——pm 篇目在 `stories/` 内，以 `entry:"phone"` 标记。

---

## 4. 核心 TypeScript 类型

> 契约草案；实现期配 zod 做运行时校验与友好报错。

### 4.1 数据包清单

```ts
export type Locale = 'zh-CN' | (string & {});

/** manifest.json */
export interface DataPackageManifest {
  schemaVersion: 3;
  packageId: string;                     // "stellasora-official-cn"
  name: string;
  version: string;                       // "2026.10.09"
  gameVersion?: string;
  generatedAt?: string;
  defaultLocale: Locale;
  locales: Locale[];
  capabilities: PackageCapabilities;
  paths: {
    collections: string;                 // catalog/collections.json
    storyIndex: string;                  // stories/index.json
    storiesDir: string;                  // stories/
    commandSchema?: string;
    optionSets?: string;
    characters?: string;
    contacts?: string;                   // contacts.json
    textDir?: string;
    assetMap?: string;
    searchIndex?: string;
  };
  attribution?: {                        // 来源/免责（合规）
    sourceName?: string; sourceUrl?: string; license?: string; notice?: string;
  };
}

export interface PackageCapabilities {
  stories: boolean;
  phone: boolean;                        // 是否含 pm 短信剧情（Heartlink 可用）
  characters: boolean;
  contacts: boolean;
  commandSchema: boolean;                // schema 非数据，推荐随包
  assets: boolean;
  search: boolean;
  branches: boolean;                     // 是否带预计算分支图
}
```

### 4.2 内容目录树（9 大类）

```ts
export type Collections = Collection[];

/** 与 stellasora-archive 的 9 大类一一对应 */
export type CollectionKind =
  | 'mainline'        // 主线（含特别篇）
  | 'character'       // 角色个人剧情（好感等级解锁；含 Heartlink 短信篇目）
  | 'activity'        // 活动剧情
  | 'secret'          // 秘闻
  | 'sidestory'       // 故事集支线
  | 'npc-bond'        // 星塔 NPC 好感
  | 'prologue'        // 序章
  | 'battle-bubble'   // 存目战斗气泡
  | 'commission';     // 委托对话

export interface Collection {
  id: string;
  kind: CollectionKind;
  title: string;                         // 卡片标题（来自数据包，不写死）
  description?: string;
  order: number;
  grouping: GroupingKind;
  groups: ContentGroup[];
  storyCount: number;
}

export type GroupingKind =
  | 'chapter'           // 章节 → 话/幕
  | 'affinity'          // 好感等级
  | 'activity-period'   // 活动期 → 阶段（三级）
  | 'settlement-type'   // 结算演出类型
  | 'storyset'          // 集 → 话
  | 'flat';

export interface ContentGroup {
  id: string;
  title: string;                        // "第一章 没有记忆的生物"
  subtitle?: string;
  era?: string;                         // "星塔历996年"
  order: number;
  stages?: ContentGroup[];              // 活动三级分组
  stories: StoryRef[];
}

/** 篇目引用（轻量；正文按需加载） */
export interface StoryRef {
  id: string;                           // "stm01_01" / "pm10301"
  title: string;                        // 来自 story/storyset* 表
  summary?: string;
  orderLabel?: string;                  // "01" / "幕间" / "终局"
  file: string;                         // "stories/pm10301.json"
  category: StoryCategory;
  entry: StoryEntryKind;                // 主要呈现形态
  characterId?: string;
  contactId?: string;                   // entry=phone 时关联联系人
  chapterId?: string;
  episodeId?: string;                   // SetIntro param[0]
  jumpTargets?: string[];
  hasBranch?: boolean;
  commandCount?: number;
  tags?: string[];
}

export type StoryCategory =
  | 'mainline' | 'special' | 'character' | 'cg' | 'bubble'
  | 'event' | 'dating' | 'secret' | 'sidestory' | 'npc-bond'
  | 'prologue' | 'battle-bubble' | 'commission';

/** 呈现形态：决定用哪个视图播放 */
export type StoryEntryKind =
  | 'avg'       // 标准 AVG 对话（阅读器）
  | 'phone'     // 手机短信（Heartlink 视图）
  | 'bubble'    // 气泡小剧场
  | 'battle'    // 战斗气泡
  | 'caption'   // 字幕/旁白为主
  | 'mixed';
```

### 4.3 剧本命令流（无损）+ 指令 schema 字典

```ts
/** stories/{id}.json */
export interface Story {
  id: string;
  title: string;
  summary: string;
  category: StoryCategory;
  entry: StoryEntryKind;
  locale: Locale;
  commands: StoryCommand[];
  meta?: StoryMeta;                      // 生成期提炼的索引信息（可选）
}

export type StoryParam = string | number | boolean | null;

/** 与原始 Lua 一一对应；允许尾部多余槽位 */
export interface StoryCommand {
  cmd: string;
  param: StoryParam[];
}

export interface StoryMeta {
  episodeId?: string;
  characters?: string[];                 // 出场说话人 id
  contactId?: string;
  sceneHeadings?: SceneHeading[];
  jumpTargets?: string[];
  bgm?: string[];
  backgrounds?: string[];
  voiceCount?: number;
  choiceGroups?: string[];
}

export interface SceneHeading {
  time: string; month: string; date: string; place: string; subPlace?: string;
}
```

```ts
/** schema/commands.json —— 由 AvgCmdDefine 转出（中文名与标签需解码转义字节） */
export interface CommandSchemaSet { commands: CommandSchema[] }

export interface CommandSchema {
  cmd: string;                          // "SetBg"
  name: string;                         // "切换背景"
  category: CommandCategory;
  allow: ConfigType[];
  preview?: boolean;
  params: CommandParamSchema[];
}

export type CommandCategory =
  | 'stage' | 'character' | 'talk' | 'phone' | 'bubble' | 'choice' | 'audio' | 'etc';

export type ConfigType = 'ST' | 'BB' | 'BT' | 'CG' | 'PM' | 'GD' | 'DP';

export interface CommandParamSchema {
  index: number;
  type: 'num' | 'str' | 'bol';
  default: StoryParam;
  input: ParamInput;
  optionSet?: string;                   // 指向 option-sets
  label?: string;
}

export type ParamInput =
  | 'ddIdx' | 'ddVal' | 'iptStr' | 'iptNum' | 'idChar' | 'idContact' | 'idRes';

/** schema/option-sets.json */
export interface CommandOptionSets { [optionSet: string]: string[] }
// Stages: ["主舞台","左半屏","右半屏","左端","右端","上端","下端"]
// TalkType: ["角色说","主角说","主角想","底部字幕","单人左","单人右","双人左","双人右","居中字幕","CG对话","全屏字幕","L2D对话"]
// MsgType: ["收到消息","直接回复消息","选项回复消息","收到 图片/表情","回复 图片/表情","系统消息"]
```

### 4.4 派生语义层（运行时，多视图共用）

```ts
export type RichText = RichTextNode[];
export type RichTextNode =
  | { type: 'text'; value: string }
  | { type: 'placeholder'; key: 'PLAYER_NAME' }           // ==PLAYER_NAME==
  | { type: 'lineBreak' }                                  // ==RT==
  | { type: 'pause' }                                      // ==W==
  | { type: 'size'; value: number; children: RichText };   // <size=47>

/** 可读单元（阅读器 / 短信共用） */
export type DerivedLine =
  | { kind: 'intro'; episodeId?: string; episode: string; title: string; summary: RichText; icon?: string }
  | { kind: 'sceneHeading'; heading: SceneHeading }
  | { kind: 'talk'; talkType: TalkType; speakerId: string; speakerName: string; text: RichText; voice?: string; portraitCue?: PortraitCue }
  | { kind: 'mainRoleTalk'; speakerId: string; text: RichText; headAnim?: string; emoji?: string }
  | { kind: 'bubble'; speakerId: string; speakerName: string; text: RichText; side: 'L' | 'R'; voice?: string; groupId?: string }
  | { kind: 'phoneMsg'; msgType: PhoneMsgType; speakerId: string; speakerName: string; text: RichText; emojiRef?: string; voice?: string; groupId?: string }
  | { kind: 'phoneThinking'; speakerId?: string; text: RichText }
  | { kind: 'caption'; text: RichText }
  | { kind: 'choice'; group: ChoiceGroup }
  | { kind: 'film'; on: boolean }
  | { kind: 'command'; raw: StoryCommand };

export type TalkType =
  | 'character' | 'mainRole' | 'mainRoleThink' | 'bottomCaption'
  | 'singleLeft' | 'singleRight' | 'doubleLeft' | 'doubleRight'
  | 'centerCaption' | 'cg' | 'fullCaption' | 'l2d';

/** SetPhoneMsg.type 归一化 */
export type PhoneMsgType = 'recv' | 'send' | 'sendChoice' | 'recvEmoji' | 'sendEmoji' | 'system';

/** 四套选项统一（普通 / 路线 / 性格 / 手机） */
export interface ChoiceGroup {
  kind: 'normal' | 'major' | 'personality' | 'phone';
  groupId: string;
  options: ChoiceOption[];
  presentation?: { mask?: boolean; side?: 'center' | 'left' | 'right'; role?: 'none' | 'mainRole' };
  branches?: Record<number, number>;                      // 选项序号 → 命令下标
}

export interface ChoiceOption {
  index: number;
  text: string;
  visible?: 'always' | 'afterLast' | 'afterAll';
  icon?: string; title?: string; description?: string;    // major
  unlockConditionId?: string; evidenceId?: string; disabled?: boolean;
  personality?: 'intuition' | 'analysis' | 'chaos';       // personality
}
```

```ts
/** 分支图（DAG）：命令流静态分析得到，供拓扑可视化与"回放任意选择" */
export interface BranchGraph {
  storyId: string;
  entry: number;
  nodes: BranchNode[];
  edges: BranchEdge[];
}
export interface BranchNode {
  id: string;                        // "cmd:{index}"
  index: number;
  kind: 'entry' | 'line' | 'choice' | 'jumpTarget' | 'exit';
  label?: string; speakerId?: string; groupId?: string;
}
export interface BranchEdge {
  from: string; to: string;
  label?: string; choiceIndex?: number;
  kind: 'fallthrough' | 'choice' | 'rollover' | 'jump';
  toStoryId?: string;                // 跨篇跳转（JUMP_AVG_ID）
}
```

### 4.5 角色与联系人（精简，服务于剧情展示）

```ts
/** characters/characters.json */
export interface CharactersDoc {
  speakers: SpeakerRegistry;             // 584 条说话人注册表
  characters: Character[];               // 精简角色展示信息
}

export interface SpeakerRegistry { [speakerId: string]: SpeakerInfo }   // "avg1_103"
export interface SpeakerInfo {
  id: string;                            // "avg1_103"
  name: string;                          // "琥珀"
  nameColor?: string;                    // 名牌底色 "#99d2d9"
  reuse?: string;                        // 立绘复用（如 avg1_133）
  suffix?: string;                       // NPC 通用后缀（"玩家"/"百姓"）
  isMainRole?: boolean;                  // avg3_100 = 主角
}

export interface Character {
  id: string;                            // "103"
  speakerIds: string[];                  // ["avg1_103"]
  name: string;                          // "琥珀"
  nameColor?: string;
  portraitRef?: string;                  // 立绘资源 id
  avatarRef?: string;                    // 头像资源 id
  emojiSetRef?: string;                  // 表情集资源引用
  contactId?: string;                    // 关联手机联系人（Heartlink）
  playable?: boolean;
}

/** contacts.json —— AvgContacts 归一化（含群聊） */
export interface ContactsDoc { contacts: Contact[] }

export interface Contact {
  id: string;                            // "103" / "999"
  kind: 'character' | 'group';
  name: LocalizedText;                   // "琥珀" / "工作永远做不完"
  signature?: LocalizedText;             // 个性签名
  landmark?: LocalizedText;              // 地标
  iconRef?: string;                      // "Icon/Head/head_10301_S"
  characterId?: string;                  // kind=character 时
  speakerIds?: string[];                 // 会话内的说话人
}

/** 多语言文本（构建时把 AvgContacts 的数组槽位归一化为 locale 映射） */
export type LocalizedText = Partial<Record<Locale, string>> & { 'zh-CN'?: string };
```

### 4.6 Heartlink（pm 的视图，无独立数据）

Heartlink **不引入新数据结构**：它是 `stories/{pmId}.json` 在 `entry === 'phone'` 时的播放模式。

```ts
/** 由 篇目 + contacts 派生，用于手机界面导航（运行时计算，不落盘） */
export interface HeartlinkCatalog {
  conversations: HeartlinkConversation[];
}
export interface HeartlinkConversation {
  contact: Contact;                      // 角色或群聊
  chapters: {
    storyId: string;                     // "pm10301"
    seq: string;                         // "01"
    title?: string;                      // 来自 storysetchapter/section
    commandCount: number;
  }[];
}
```

**手机命令语义**（`Story.commands` 中出现）：
```ts
| { cmd: 'SetGroupId'; param: [string] }                                          // 话题分组
| { cmd: 'SetPhone'; param: [0|1|2|3, 0|1, string] }                              // 手机进出/清理/联系人 id
| { cmd: 'SetPhoneMsg'; param: [0|1|2|3|4, string, string, string, string, boolean, string] }
| { cmd: 'SetPhoneThinking'; param: [string, string, string, string] }            // "正在输入"
| { cmd: 'SetPhoneMsgChoiceBegin'; param: [string, string, string, string, string, string, string, string] }
| { cmd: 'SetPhoneMsgChoiceJumpTo'; param: [string, string] }
| { cmd: 'SetPhoneMsgChoiceEnd'; param: [string] }
```
- `SetPhoneMsg.type`：`0` 对方文本 / `1` 本人文本 / `2` 系统 / `3` 对方表情 / `4` 本人表情。
- 正文含 `==PLAYER_NAME==` 占位符（渲染时替换）。

### 4.7 文本表与本地化

```ts
/** text/{locale}/*.json —— 沿用游戏扁平键，便于直接转出 */
export interface TextTable {
  locale: Locale;
  entries: Record<string, string>;       // "Story.100.1": "第一话 梦醒时分"
}
```
UI 自带一份**简中界面文案**（软件资产，非游戏内容）；章节名/角色名/系统提示优先从包内取，缺失回退自带。

### 4.8 资源映射

```ts
/** assets/asset-map.json */
export interface AssetMap { [assetRef: string]: AssetEntry }
export interface AssetEntry {
  url: string;
  kind?: 'image' | 'audio' | 'video' | 'live2d' | 'font' | 'other';
  meta?: Record<string, unknown>;
}
```
剧本中出现的资源 id 类型：背景/前景/立绘（`BgCgFgResName`，如 `story_main_01_004`）、特效/转场图（`BgEffectResName`/`FxNames`/`TransKeys`）、BGM/音效/语音（如 `m13`、`vo_BBm00_01_001`）、表情/图片（`PicEmoji`，如 `emoji_flower_c`）、角色姿势/脸（`CharPose_0`/`002`/`CharEmoji`）、联系人头像（`Icon/Head/head_10301_S`）。

### 4.9 数据源统一接口

```ts
export interface DataSource {
  readonly kind: 'remote' | 'local';
  readonly id: string;
  readonly name: string;
  getManifest(): Promise<DataPackageManifest>;
  getCollections(): Promise<Collection[]>;
  getStoryIndex(): Promise<StoryRef[]>;
  getStory(id: string): Promise<Story>;
  getCommandSchema?(): Promise<CommandSchemaSet>;
  getOptionSets?(): Promise<CommandOptionSets>;
  getCharacters?(): Promise<CharactersDoc>;
  getContacts?(): Promise<ContactsDoc>;
  getTextTable?(locale: Locale, name: string): Promise<TextTable>;
  getAssetUrl?(ref: string): Promise<string | null>;
}
```

### 4.10 诊断

```ts
export interface Diagnostic {
  level: 'info' | 'warn' | 'error';
  code: string;                          // "UNKNOWN_COMMAND" / "PARAM_MISSING"
  message: string;
  storyId?: string; cmd?: string; commandIndex?: number;
}
```

---

## 5. 数据生成管线（供你构建数据库）

```mermaid
flowchart LR
  A[lua.arcx 解出的 AVG lua] --> B[stories/*.json 无损命令流]
  A5[tmp_avgcmddefine.lua] --> E[schema/commands.json]
  A6[tmp_paramoption.lua] --> E2[schema/option-sets.json]
  A4[avgcharacter.lua] --> D[characters/characters.json]
  A7[AvgContacts.lua] --> F[contacts.json]
  C[data/language/zh_cn] --> G[text/zh-CN/*.json]
  B & G --> H[catalog/collections.json 归组]
  B --> I[entry 判定: phone/avg/bubble...]
  B --> J[meta: 出场角色/场景卡/跨篇跳转]
  G --> H
  F --> K[HeartlinkCatalog 运行期派生]
  B & D & E & F & G --> L[diagnostics.json]
```

**建议构建步骤**（数据侧脚本，不属软件仓库）：
1. `build-stories`：扫描 AVG lua（或已解码 JSON）→ `stories/{id}.json`（无损）+ `stories/index.json`。
2. `build-schema`：解析 `AvgCmdDefine`/`paramoption`（**十进制转义字节→中文**）→ `schema/*.json`。
3. `build-contacts`：解析 `AvgContacts.lua` → `contacts.json`（数组槽位→locale；
   区分 `kind: character|group`）。
4. `build-characters`：合并 `avgcharacter` + 少量 `character`（名称）→ `characters/characters.json`。
5. `build-text`：`data/language/zh_cn/*.json` → `text/zh-CN/*.json`（原样扁平键）。
6. `build-collections`：依 `story`/`storychapter`/`storyset*` 表 + 文件名前缀归组 9 大类 → `catalog/collections.json`；同时为每篇判定 `entry` 与 `contactId`。
7. `build-manifest`：汇总能力/路径 → `manifest.json` + `diagnostics.json`。

---

## 6. 原始数据 → 数据包 映射对照

| 原始来源 | 数据包 | 备注 |
|---|---|---|
| `arcx_out/.../avg/_cn/config/{id}.lua` | `stories/{id}.json` | `{cmd,param}` 无损，参数键名统一 `param` |
| `tmp_avgcmddefine.lua` | `schema/commands.json` | 转义字节→中文 |
| `tmp_paramoption.lua` | `schema/option-sets.json` | 同上 |
| `avgcharacter.json` | `characters/characters.json#speakers` | 说话人显示名/名牌色/reuse |
| `AvgContacts.lua` | `contacts.json` | 手机联系人 + 群聊；签名/地标/头像 |
| `data/language/zh_cn/*.json` | `text/zh-CN/*.json` | 扁平键原样 |
| `story.json` / `storychapter.json` / `storyset*` | `catalog/collections.json` | 章节/话/集标题 |
| 游戏安装目录资源 | `assets/asset-map.json` | 用户自备，id 不透明 |
| `pm*` 剧本 | `stories/pm*.json`（`entry:"phone"`） | Heartlink 视图即其播放形态 |

---

## 7. 已确认决策（本轮收敛）

| # | 事项 | 结论 |
|---|---|---|
| 1 | 指令 schema 位置 | **随数据包携带**（schema 是结构定义、非游戏内容数据，合规） |
| 2 | Heartlink 数据来源 | **就是 pm 剧本**；不设独立数据集，Heartlink 为 `entry:"phone"` 的播放视图；姓名/签名/地标取自 `AvgContacts` |
| 3 | 数据范围 | **只做剧情相关**；不做图鉴/数值/养成类（CG 图鉴、秘纹、词典、成就、怪物、物品、命运卡、好感奖励等一律不纳入） |
| 4 | 数值类 protobuf 表 | 不纳入 |
| 5 | 多版本数据（CBT2 等） | 属数据不属模型；模型与来源解耦，任意版本只是另一个数据包 |

**仍需你提供**：游戏原始 UI 截图（主菜单 / 剧情播放含选项 / 章节选单 / **手机 Heartlink 界面**）+ 游戏字体。其余无阻塞。
