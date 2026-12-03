# 星塔旅人 粉丝工具 · 数据模型与数据包规范（v3 定稿）

> **数据包规范的唯一权威**。文档索引见 [`README.md`](./README.md)；解析管线见 [`parser.md`](../../nova-archive-data/docs/parser.md)；
> 视觉与素材见 [`ui-spec.md`](./ui-spec.md)；项目状态见 [`progress.md`](./progress.md)；
> 立项计划书与提案原文在 [`archive/`](./archive/)（仅留档，不代表现状）。

> 状态：按你确认的四点收敛完毕（schema 非数据 / 心链=pm / 只做剧情 / 不涉及 CBT2）。
> 设计依据：原始 Lua（`AvgCmdDefine` 指令 schema、`AvgContacts` 手机联系人、`avgcharacter` 说话人名字、`data/language/zh_cn` 文本表）
> 参考项目：`419bw/stellasora-archive`（9 大类、分支拓扑、编译管线 IR 思想）、`stella-sora/heartlibrary`（pm 的手机视图）

---

## 0. 设计总则

1. **无损优先**：游戏原始命令流 `{cmd, param}` 原样保留，阅读视图一律运行时派生。
2. **语义靠字典**：随包附带「指令 schema 字典」（由 `AvgCmdDefine` 转出），UI 按位置读懂每个参数，而非硬编码下标。
   > 注：schema 是**结构定义、不是游戏内容数据**，因此随包携带合规且必要。
3. **内容与软件彻底解耦**：软件不内置任何游戏文本/角色/目录/联系人；连指令字典与文字表都由数据包提供。
4. **只做剧情相关**：范围 = 一切含文本的剧情（主线/特别篇/角色个人/活动/秘闻/故事集/NPC 羁绊/序章/战斗气泡/委托对话）+ 其必需的展示元数据（说话人、联系人、章节名、资源映射）。**不做**图鉴/数值/养成类（CG 图鉴、秘纹唱片、词典、成就、怪物、物品、命运卡、好感奖励等）。
5. **心链是 pm 的一种播放形态，不是独立数据集**：`pm*` 剧本本身就是手机聊天命令流，心链视图直接消费它；手机 UI 的姓名/签名/地标/头像来自 `AvgContacts`。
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
| 心链 `character` | 120 | 好感等级 `affinity` |
| 活动剧情 `activity` | 105 | 活动期 → 阶段 `activity-period` |
| 秘闻 `secret` | 24 | 扁平/故事集 |
| 故事集支线 `sidestory` | 53 | 集 → 话 `storyset` |
| 星塔 NPC 好感 `npc-bond` | 8 | 扁平 |
| 序章 `prologue` | 2 | 扁平 |
| 存目战斗气泡 `battle-bubble` | 6 | 扁平 |
| 委托对话 `commission` | 111 | 结算演出类型 `settlement-type` |

**借鉴**：`lua→命令IR→语义passes→多端渲染` 的 IR 思想 → 我们的「派生层」；DAG 拓扑纯函数布局 → 分支图；诊断登记 → 导入诊断；检索索引内嵌 → 本地检索。
**超越**：交互式阅读器（打字机/回放/逐句 seek）、可点击回放的分支拓扑、心链手机还原、多数据源/远程源、PWA 离线。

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

### 2.2 说话人名字（`avgcharacter.json`，584 条）
`{ id:"avg1_103", name:"琥珀", name_bg_color:"#99d2d9", reuse:"avg1_133", surfix:"玩家" }`

**本工具是纯文本剧情站，只需要其中的 `id → name`**：剧本里台词只带 `avg1_103` 这类 id，要显示「琥珀」就必须有一张名字表。除此之外的字段（`name_bg_color` 名牌底色 / `reuse` 立绘复用 / `surfix` / 立绘 / 头像 / 表情 / 皮肤）**一律不用**——纯文本站不涉及图片与演出。
> 因此不设「角色实体」，只保留一张扁平 **说话人名字表** `speakers.json`（见 §4.5）。主角立绘为 `avg3_100`（女）/ `avg3_101`（男）。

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

### 2.5 数值表 `.bytes` 二进制格式（实测破解，禁止正则解析）

> 解包链：`Persistent_Store/Tables/data.arcx` → `unpacked/data/bin/*.bytes`（protobuf 数值表，魔数 `0x00039354`）。
> **解析必须是标准线格式顺序读取，严禁正则/锚点扫描**——旧锚点法把 story 表解成 188 行且第 5 行起 id 错位，正确为 196 行。

**文件布局**（story/chat/storychapter/storychaptertimestamp 四表验证：精确消费到 EOF、行数与头部声明一致）：

```
u32  magic = 0x00039354        # 小端
u16  版本串长 + 版本串           # "0.1.0.2"
u8   1                          # 未知标志（两表均 1）
u8   1                          # 未知标志
u32  行数                       # 小端
随后逐行，背靠背、无分隔：
  u32  key                      # 行主键（表主键，与 f1 一致性可校验）
  u16  行消息字节数
  ...  protobuf 行消息           # 标准 tag = field<<3 | wireType，0=varint 1=64bit 2=length-delim 5=32bit
```

**story.bytes 行字段**（field 号即游戏表列；196 行）：

| field | 语义 |
|---|---|
| 1 | Id（行主键，key 应相等） |
| 2 | StoryId（脚本名，如 `STm01_01` / `BAm01_05`） |
| 3 | 时间映射键（字符串，如 `"1008"`；仅部分章存在，ch10 B/C 线用它对齐 A 线列） |
| 4 | Chapter（章号；表 7 = 特别篇 6.5，8-10 对应显示 07-09） |
| 5 | Index（语言键，指向 `story.json`，如 `Story.100.4`） |
| 6 | Title（语言键，关卡名 `.1`） |
| 7 | 语言键（关卡介绍 `.2`） |
| 10 | IsBranch（终局/BE 小卡） |
| 11 | IsBattle（战斗关卡 `BAm*`/`BT`） |
| 14 | 奖励 JSON |
| 15 | **ParentStoryId（repeated，指向表内脚本名）**——拓扑边真源；185 次出现全命中脚本集，9 行多值即汇合节点 |
| 17 | 自引用（非父节点，忽略） |

**f9 = 游戏线路图列标识**（`C{章}_{列}`，如 `C01_05`；同列分叉带 `_a/_b/_c` 单字母后缀，去后缀归主干列；双字母后缀 `_ba/_bb` 是独立顺序关不合并；`CBA{章}_{N}` = 战斗后桥接关/战斗编号，自成列；每章恰一行无 f9 = 章首列）。**列位真源是 f9 分组 + 组内拓扑深度排序**——战斗行挂在父关卡之后（如 BAm06_01 父=02 关分支 → 列在 02 组后），其 f9 序号只是战斗编号而非列位。

**chat.bytes 行字段**（心链会话目录；498 行 / 63 个 pm 会话）：
f1=Id、f2=AddressBookId（联系人，连 `AvgContacts`）、f3=AVGId（`PM10301`）、f4=AVGGroupId（分段序号 `"01"`）、f9/f10=解锁条件/参数。同一 AVGId 多行为不同分段，联系人映射取首个分段。

**文件名还原**：arcx 条目名是 xxhash，`unpacked/data` 根下的 hash 文件靠 `ss_tools/fk/HashName.lst` 还原真实表名（如 `A82B2DEB53B61B9B` = `bin/chat.bytes`、`0506A8C8CBEDBB44` = `bin/story.bytes`）；`unpacked/data/bin/` 已按真实表名就位。

**解析实现**：[nova-archive-data](../../nova-archive-data) 的 `scripts/build-data-package.ts`（通用解析器 `src/parse/table-bytes.ts` 的 `parseTableBytes` / `pbReadVarint`，行数不符 / key 不一致 / 消息未对齐一律抛错进 diagnostics）；消费方 `decodeStoryTable`（线路图）、`decodeChatTable`（pm→联系人权威映射）。

---

## 3. 数据包物理结构

```
stella-data-package/
├─ manifest.json                  # ① 入口：版本 + 能力 + 路径
├─ catalog/
│  ├─ collections.json            # ② 9 大类目录树
│  └─ activity-themes.json        # ②′ 活动期次对照（期次 ↔ 活动主题 ↔ 素材，可选）
├─ stories/
│  ├─ index.json                  # 篇目 → 文件（按需懒加载）
│  └─ {storyId}.json              # 单篇命令流（无损）
├─ speakers.json                  # ③ 说话人名字表（avg1_103 → 琥珀）+ 主角名占位配置
├─ avg-character.json             # ③′ AvgCharacter 原表（全量：id/name/surfix/名牌色/立绘复用/版本），映射页用（可选）
├─ contacts.json                  # ④ 手机联系人/群聊（AvgContacts：名字/签名/地标，纯文本）
├─ schema/
│  ├─ commands.json               # ⑤ 指令 schema 字典（AvgCmdDefine）
│  └─ option-sets.json            # 参数枚举集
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
│  └─ search-index.json          # ⑦ 离线检索索引（可选，可前端现建）
└─ diagnostics.json               # ⑧ 生成期诊断登记（可选）
```

> 软件只读 `manifest.json`，其余按 `manifest.paths` 按需加载。**没有独立 heartlink 目录**——pm 篇目在 `stories/` 内，以 `entry:"phone"` 标记。

> **篇目 id 的大小写就是游戏剧本文件名的大小写**（`STm04_01` / `BBm00_01` / `DP_single04` / `PM10302` / `CG_110_01`）。
> 解包时靠 `HashName.lst` 还原名字，而那份清单是全小写的，曾让 208 篇 id 丢掉大小写；现在构建期按 LuaS 头部的
> debug source 串（`...\Config\STm04_01.lua`）逐篇归一，包内不再混写。前端仍按大小写不敏感兜底
> （旧链接 / 旧进度里的 id 可能少大小写），见 `reader-store` 的 `progressOf` 与 `ReaderPage` 的 ref 查找。

> **检索索引版本**：每条 doc 带 `kind`（`talk` / `bubble` / `choice` / `scene`）、`time`
> （向上推到最近的日期/时钟标记：场景标题的日期时钟，或旁白里的「第二天」「花月 26日」）、
> `era`（向上推到最近的年代标记：「星塔历996年」这类年份，或「遥远的过去」这类年代词，
> 一旦出现整篇生效），以及 `variants`（同一句台词的其他版本：男主台词、中配/日配字幕是两版译文）。
> **检索不分性别与配音语言**：`variants` 里的文本一并参与匹配，命中哪一版就展示哪一版
> （`results.matchedText`），否则会出现「搜得到女主那句、搜不到男主那句」。
> 预置索引按列式行存储落盘（`fields` 表头 + `docs` 行数组，`lower` 不落盘、加载端现算），
> 编解码见 `core/passes/beats` 的 `encodeSearchDocs` / `decodeSearchPreset`，与数据仓库共享同一份实现；
> 旧版 `{ docs }` 对象数组格式仍可识别。
> 缺任一必填字段的旧索引会被前端判为过期并回退到运行时重建（`search-index.presetIsCurrent`）；
> 索引格式口径变化时改 `INDEX_REVISION` 让 IndexedDB 缓存一起失效。
> 展示层对 `era` 回退到线路图章节时代（`chapter.era`），对 `time` 回退到关卡时间（节点 `time`），
> 两者都没有才显示「??:??」。全占位的场景标题（`??:?? · ??月 ??日 · ???? 白色房间`）不做未知回退，
> 原样保留整条（含地点）。时段词（清晨/深夜）不收录：词形上易误判且信息量低。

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
    speakers?: string;                   // speakers.json
    avgCharacter?: string;               // avg-character.json
    contacts?: string;                   // contacts.json
    textDir?: string;
    assetMap?: string;
    searchIndex?: string;
    activityThemes?: string;             // catalog/activity-themes.json
  };
  attribution?: {                        // 来源/免责（合规）
    sourceName?: string; sourceUrl?: string; license?: string; notice?: string;
  };
}

// diagnostics.json 不在 manifest.paths 里：按约定位置读取，缺失或格式不符都只降级为空表，
// 消费方是 `PackageSource.getDiagnostics()` → 设置页「数据包 · 诊断」。

export interface PackageCapabilities {
  stories: boolean;
  phone: boolean;                        // 是否含 pm 短信剧情（心链可用）
  speakers: boolean;                     // 说话人名字表（无则台词只能显示原始 id）
  avgCharacter?: boolean;                 // AvgCharacter 原表（映射页需要；缺则映射页降级为只有名字）
  contacts: boolean;                     // 手机联系人/群聊文本
  commandSchema: boolean;                // schema 非数据，推荐随包
  assets: boolean;                       // 可选：如需展示背景/立绘等资源
  search: boolean;
  branches: boolean;                     // 是否带预计算分支图
}
```

### 4.2 内容目录树（9 大类）

```ts
export type Collections = Collection[];

/** 与 stellasora-archive 的 9 大类一一对应（`cg` / `event` 是 story-data 实际输出的写法） */
export type CollectionKind =
  | 'mainline'        // 主线（目录里还混着诺瓦异闻 stsp*，见 §12.14 的 idPrefix 认领）
  | 'character'       // 心链（好感等级解锁；篇目 id `pm*`，原名「角色个人剧情」）
  | 'activity'        // 活动剧情
  | 'event'           // 活动剧情（story-data 实际写法，与 activity 同类）
  | 'cg'              // CG（目录里混着有剧情的 cg_xxx 与无剧情的 cg_disc 立绘）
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
  ownerId?: string;                     // 归属编号（如角色剧情 103），仅用于分组，非角色实体
  contactId?: string;                   // entry=phone 时关联手机联系人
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
  | 'phone'     // 手机短信（心链视图）
  | 'bubble'    // 气泡小剧场
  | 'battle'    // 战斗气泡
  | 'caption'   // 字幕/旁白为主
  | 'mixed';
```

### 4.3 剧本输入与命令流（无损）+ 指令 schema 字典

**两种输入源，二者归一到同一命令 IR**（详见 [`docs/parser.md`](../../nova-archive-data/docs/parser.md)）：

| 来源 | 文件 | 处理 |
|---|---|---|
| **原始解包 Lua**（推荐，真源） | `stories/{id}.lua` | 软件内 `lua-lexer` + `lua-parser` 直接解析 → Command IR |
| 预导出 JSON | `stories/{id}.json` | 直接读 `{cmd,param}` → Command IR |

> 支持直接吃原始 Lua，**不再依赖上一个 AI 导出的 JSON**（那份用正则，丢了分支/短信/气泡/时间地点）。

```ts
/** stories/{id}.json（JSON 输入源；Lua 输入源由解析器直接产生 Command IR） */
export interface Story {
  id: string;
  title: string;
  summary: string;
  category: StoryCategory;
  entry: StoryEntryKind;
  locale: Locale;
  commands: StoryCommand[];
  meta?: StoryIndexMeta;                 // 生成期提炼的索引信息（可选）
}

export type StoryParam = string | number | boolean | null;

/** 与原始 Lua 一一对应；允许尾部多余槽位 */
export interface StoryCommand {
  cmd: string;
  param: StoryParam[];
}

/** 生成期索引信息（供列表/检索，非必要） */
export interface StoryIndexMeta {
  episodeId?: string;
  speakerIds?: string[];                 // 出场说话人 id（供检索/统计，可选）
  contactId?: string;                    // entry=phone 时所属手机联系人
  sceneHeadings?: SceneHeading[];
  jumpTargets?: string[];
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

### 4.4 派生语义层 `Beat[]`（运行时，多视图共用）

> **解析器与全部算法见 [`docs/parser.md`](../../nova-archive-data/docs/parser.md)**（对齐 `reference/upstream-archive/`）。
> 命令流经「Lua 词法 → 语法 → 命令 IR → 语义 passes」得到 `Beat[]`：阅读器 / 手机视图 / 分支图 / 检索共用同一份产物。

```ts
/** 原始命令流 → Beat[] 的产物 */
export interface ExtractResult { meta: StoryMeta; beats: Beat[] }
export interface StoryMeta { recap: string; episode: string; title: string }

export type Beat =
  | { k: 'talk'; speaker: string; text: string; thought: boolean; sticker: boolean; channel: 'talk' | 'msg' }
  | { k: 'bubble'; speaker: string; text: string }
  | { k: 'choice'; kind: ForkKind; groupId: string; idx: number; prompt: string; options: BeatOption[] }
  | { k: 'branch_open'; option: string; group: string; beginIdx: number; pick: number }  // 进入某分支首句
  | { k: 'merge'; count: number; forks: number; silent: string[]; groups: string[]; beginIdxs: number[] }  // 分支合流
  | { k: 'wave'; no: string }                                  // SetGroupId 分话/分段
  | { k: 'scene'; time: string; date: string; place: string }  // SetSceneHeading
  | { k: 'marker'; kind: string; label?: string };             // 条件标记（可选）

export interface BeatOption { title: string; desc: string; ev: string }  // ev = 跳转证据 id
export type ForkKind = 'major' | 'personality' | 'generic' | 'phone';
```

**要点**（详见 parser.md §5）：
- **分支归属靠帧栈**：Begin 压帧、`*ChoiceJumpTo` 设当前分支、`*ChoiceRollover` 清空、`*ChoiceEnd` 出栈；台词归到最内层活跃分支。**四种方言一律压栈**（早期「phone 不入帧栈」是误判，已修）。
- **选项组作用域用 `beginIdx`，不能用 group id**：同篇剧本里 group id 会重复（597 篇中 56 篇），`choice.idx` / `branch_open.beginIdx` / `merge.beginIdxs` 都是 Begin 命令下标；`group`/`groupId` 只作展示。
- **动画帧折叠**：淡化动画产生的同句多帧用签名比较去重，只留最终状态。
- **四套选项方言分别取位**（major / personality / generic / phone 的 param 布局不同；`generic` 无提示语槽位）。
- **文本槽位合并**：`SetBubble` 取 `2/5/8/9`，其余取 `2/6/7/8`。
- 分支跳转、回放定位、检索命中**统一用命令的文档序 `idx`**（稳定身份）。
- **选项记忆键 `pickKey(group, beginIdx)`**（`src/core/player/interpreter.ts`）：`snapshot.picks` 存 0 基选项下标；命令侧 `ChoiceJumpTo.param[1]` 是 1 基，比较/查找前必须 `+1`。

```ts
/** 富文本：渲染期由清洗后的文本 + 引擎标记解析得到 */
export type RichText = RichTextNode[];
export type RichTextNode =
  | { type: 'text'; value: string }
  | { type: 'placeholder'; key: 'PLAYER_NAME' }           // ==PLAYER_NAME==
  | { type: 'lineBreak' }                                  // ==RT==
  | { type: 'pause' }                                      // ==W==
  | { type: 'size'; value: number; children: RichText };   // <size=47>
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

### 4.5 说话人名字表与联系人（纯文本，最小化）

> 纯文本剧情站只需要两样东西：**谁在说话**、**手机里谁是谁**。均无图片、无立绘、无皮肤。

```ts
/** speakers.json —— 扁平的「说话人 id → 显示名」映射（剧本里台词只带 id） */
export interface SpeakersDoc {
  names: Record<string, string>;         // "avg1_103": "琥珀"
  narrationIds?: string[];               // ["0"] 旁白：名字为空，游戏不画名牌
  /** 主角名可被玩家改写；正文中的占位符在渲染时替换 */
  player?: {
    speakerIds: string[];                // ["avg3_100","avg3_101"] 主角立绘（女/男），显示玩家昵称
    talkIds?: string[];                  // ["1"] 剧本里的玩家占位 id，同样显示玩家昵称
    defaultName: string;                 // "主角"
    placeholders: string[];              // ["==PLAYER_NAME=="]
  };
}
```

> `AvgCharacter` 有两条**空名**记录，运行时取名只读 `name`（不读 `surfix`），因此空名即「不画名牌」；
> 两者靠构建期读 `surfix` 区分：`surfix="旁白"` 的 id `"0"` 是旁白行，`surfix="玩家"` 的 id `"1"` 是玩家台词。
> 剧本里 `"0"` 约 2878 行（多为叙述）、`"1"` 约 548 行；漏归类会让阅读器渲染空白说话人。

```ts
/** contacts.json —— AvgContacts 归一化（含群聊）；只保留文本字段 */
export interface ContactsDoc { contacts: Contact[] }

export interface Contact {
  id: string;                            // "103" / "999"
  kind: 'character' | 'group';           // 角色联系人 / 群聊
  name: string;                          // "琥珀" / "工作永远做不完"
  signature?: string;                    // 个性签名（手机界面展示）
  landmark?: string;                     // 地标（手机界面展示）
  speakerIds?: string[];                 // 会话内出现的说话人（用于把篇目归到该会话）
}
```

**多语言说明**：`speakers.json` / `contacts.json` 当前只存简中文本（`string`），后续扩展多语言时改为按 `locale` 分文件或字段包裹即可，结构不变。

### 4.5.1 AvgCharacter 原表（可选，映射页数据源）

> `speakers.json` 是「瘦版」原表（只留 `id → name`）；**映射页**要展示完整角色映射（名字 / 后缀 / 名牌色 / 立绘复用 / 版本），因此额外落一张全量表。

```ts
// avg-character.json —— AvgCharacter 原表全量记录（顺序即原表顺序）
export interface AvgCharacterDoc {
  records: AvgCharacterRecord[];
}

export interface AvgCharacterRecord {
  // 角色 id（"0" / "avg1_103" / "avg3_100"）
  id: string;
  // 显示名；"0"（旁白）/"1"（玩家）为空串
  name?: string;
  // 后缀：仅 "0"=旁白、"1"=玩家、"avg3_100"/"avg3_101" 两条主角有值
  surfix?: string;
  // 名牌色 hex，如 "#0ABEC5"
  nameBgColor?: string;
  // 立绘/资源复用指向的另一个 id，如 "avg1_133"
  reuse?: string;
  // 资源版本号，如 "1.2.0"
  ver?: string;
}
```

- **可选**：`manifest.paths.avgCharacter` 缺省时，映射页降级为「只有 id + 名字」（回退读 `speakers.names`），不报错。
- **字段命名**：源表是 snake_case（`name_bg_color`），落盘统一 camelCase（`nameBgColor`）。
- **转义字节**：源表里的 `\ddd` 序列在构建期还原为中文字符后再落盘。
- 章节映射表**不落盘**：它由 `catalog/collections.json` + `text/zh-CN/storychapter.json` / `storysetchapter.json` / `chapter.json` 在前端运行期派生（见 `src/features/mapping/mapping-data.ts`），因为映射关系随目录结构变化、拆表反而更容易失配。

### 4.6 心链（pm 的视图，无独立数据）

心链 **不引入新数据结构**：它是 `stories/{pmId}.json` 在 `entry === 'phone'` 时的播放模式。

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

### 4.7.1 台词变体（文本语言 × 语音语言 × 性别）

一条台词命令有**四个文本槽位**（布局，不是四份副本），游戏按 `ProcAvgTextContentFallback`
（`utils.lua`，入参 `sTextLan` / `sVoLan` / `bIsMale`）挑一个非空槽位显示。数据包原样保留这张布局，
**不预先把某一套写死**；阅读时按偏好取值。

实测填法（本版 66692 条台词/气泡/短信）：**98.9%（65957 条）只填了中文女版一个槽位**，
1.1%（735 条）多填一个版本——其中 693 条是日配版字幕、42 条是气泡的日配版字幕、10 条是男主演台词；
**没有任何一条同时填三或四个槽位**。

| 命令 | 中文·女 | 中文·男 | 日文·女 | 日文·男 |
|---|---|---|---|---|
| `SetTalk` / `SetPhoneMsg` | `param[2]` | `param[6]` | `param[7]` | `param[8]` |
| `SetBubble` | `param[2]` | `param[5]` | `param[8]` | `param[9]` |
| `SetChoiceBegin`（选项列，数组） | `param[3]` | `param[10]` | `param[12]` | `param[13]` |
| `SetPersonalityChoice` | `param[2..4]` | `param[10..12]` | — | — |

- **取词规则**（与游戏逐行一致，实现见 `src/core/parse/text-rules.ts` 的 `pickVariant`）：
  先按「文本语言 → 性别」排主序列，日文文本缺日文时回落中文；
  语音语言与文本语言不同时，把配音语言那一版压到最高优先级（字幕跟配音走）。
- **偏好**（设置 · 阅读偏好 · 台词版本）：`textLang`（中文 / 日文）、`voiceLang`（中配 / 日配）、
  `playerGender`（女 / 男）。默认与 CN 客户端一致：中文文本 + 日配 + 女主。
- **包里不重复存同一句话**：与中文女版完全同文的变体槽位在构建期清空（空串本身就是「回退到上一级」的语义），
  取词结果不变，见 `nova-archive-data` 的 `TEXT_VARIANT_DEDUPED` 诊断。本版实测清空 7 个槽位——
  这 7 处是游戏数据自己的冗余（作者把变体填成了同一句），不是我们造的。
- **注意**：CN 版里「日文」两列装的是**日配版台词的中文字幕**（逐句翻译与中配版不同），不是日文字符串——
  切换语音语言读到的是另一版译文，这正是游戏里中配/日配字幕不一致的来源。

### 4.8 资源映射

```ts
/** assets/asset-map.json —— 数据包侧资源映射（早期设计；当前项目不使用） */
export interface AssetMap { [assetRef: string]: AssetEntry }
export interface AssetEntry {
  url: string;
  kind?: 'image' | 'audio' | 'video' | 'live2d' | 'font' | 'other';
  meta?: Record<string, unknown>;
}
```

剧本中出现的资源 id（背景/立绘/特效/BGM/语音/表情等）在**纯文本模式下不解析、不展示**，仅原样保留在命令流里以便将来可选启用。

> **现状（2026-10-16，与本节早期设计不同，以此为准）**：图片素材**不走数据包**，统一由前端从 ennead 素材 API
> （`https://api.ennead.cc/stella/assets/{friendlyName}.png`）拉取——头像 / 表情贴纸 / 线路图预览图 / 选章海报卡章节图均如此。
> 要点：① 素材 friendlyName 清单固化为 `src/core/assets/catalog.ts`（API 无列表端点，需手动更新）；
 ② 头像由 `speakers.json` key（`avg1_103` 等）经立绘命名规则推导 URL；③ 表情贴纸由 `SetPhoneMsg` 的资源名字段推导；
 ④ 预览图/章节图由 `storychapter` 表字段推导；⑤ 语义见 [`ui-spec.md`](./ui-spec.md) §10。
 `asset-map.json` 仅作为数据包的可选扩展保留在规范里，当前既不由构建脚本产出，也不被前端消费。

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
  getSpeakers?(): Promise<SpeakersDoc>;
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

### 4.11 主线线路图（`catalog/mainline-topo.json`）

游戏内「主线选章 → 章节线路图」的落盘模型。**两个时间概念严格分离**：
`node.time` = 关卡的剧情内实际时间（tooltip 展示）；`chapter.colTimes` = 列的排序轴时间（列顶胶囊）。

```ts
export interface MainlineTopo { chapters: MainlineChapter[] }

export interface MainlineChapter {
  chapter: number;      // 数据表章号（1-6 主线，7=特别篇 6.5，8-10 对应显示 07-09）
  label: string;        // 「第九章」（storychapter.1）
  name: string;         // 章名（storychapter.2）
  era: string;          // 年代（storychapter.3）
  nodes: MainlineNode[];
  edges: MainlineEdge[];      // { from, to }，值为 script 名
  colTimes?: string[][];      // 排序轴：colTimes[depth] = 该列胶囊文本（如 ["雾月 千塔日 15:00"]）
}

export interface MainlineNode {
  script: string;       // Story 表脚本名（STm09_03_a / BAm09_BT01）
  storyId?: string;     // 对应剧本 id（小写），有则可点进阅读器
  code: string;         // 编号（01 / 08A / BT03 / 幕间 上 / 终局）
  title: string;        // 关卡名（story 表 .1）
  desc?: string;        // 关卡介绍（story 表 .2）
  image?: string;       // 预览图（预留）
  kind: 'story' | 'battle' | 'memory';
  time?: string;        // ★该关卡自身实际时间（tooltip）；无自身时间才回退排序时间
  depth: number;        // 列（排序轴位置）
  lane: number;         // 车道（行；可含 .55 步进的去重叠偏移）
  be?: MainlineNode[];  // 终局/IsBranch 小卡（叠父卡下方，同列不占车道）
}
```

**数据来源（官方布局，反编译 `ChapterLineCtrl` 证实）**：
游戏线路图 UI 由 `UI/MainlineEx/goChapter_{curChapter}.prefab` 驱动（curChapter：表 ch7 特别篇 6.5 = 65，其余 = 章号）：
- **列** = prefab `Content` 下以数字命名的列容器（顺序即列序）；
- **列时间** = `StoryChapterTimeStamp.{curChapter*100 + 列容器名}.1`（`RefreshTimeStamp` 公式）——**ts 表是「列时间槽表」而非关卡时间戳**（如 ch3 的 ts303=「红霞日 07:30」只对应列 3，与任何行 id 无关）；
- **卡片** = 列容器 `goGrid` 的子节点名（avgId）；**车道 = 卡片 RectTransform 的 y 坐标**（聚类离散化为整数序，主道=0、上为正）——官方 y 为手工摆放的非均匀间距（如 ch6 双线章：A 线 +2 车道延续、B 线 0 车道），12→13 这类不汇合的跨列线因此沿自己车道水平直行、不被中间列卡片遮挡；
- **不在 prefab 列内的行**（终局/分支变体）= 叠父卡小卡（对应游戏 `BranchRoot`/`BranchGrid_*`）。

prefab 层级用 UnityPy（`pip install UnityPy`）提取：遍历 `Persistent_Store/AssetBundles/ui_mainlineex.unity3d`（依赖 CAB 所在 bundle：global/ui_topbarex/ui_activity_10111/ui_avg/ui_big_sprites）内全部 Transform/RectTransform 的 typetree，找 `goChapter_*` 子树中「数字名列容器 → goGrid 子节点」，产出 `mainline-layout.json`（构建输入，`--layout` 参数）。`Story` 表 f3（仅 ch10）即 `nodeTimeStampIndex`=列容器名，可与 prefab 交叉验证。

无官方布局的章（特别篇 6.5 的 goChapter_65 不在本地 bundle）回退推算：f9 分组 + 组内最大拓扑深度排列，列时间取「组内表序第一个可用时间（自身 ts → f3 ts → 剧本场景头）」，战斗关无源时间就近取邻列。

**车道规则（官方布局章）**：① 列内按关卡编号（code）排序居中作为初始展开位——「A 上、B 中、C 下」由上到下（排序键：数字前缀数值序 01A<02A<12，战斗卡 BT 在后，script 兜底）；② 迭代对齐（6 遍，列从左到右）——**1:1 延续卡**（父单子）向父车道对齐（分支长链拉成水平线，如 ch10 三线）；**分叉成员**（父有多子）保持初始展开位；**多父**（汇合）取父均值；**短支锁定**（父多子+唯一子是汇合点）不参与对齐；③ 同列严格递增约束（保序投影）；④ **主链拉直**（显示七/八章，表 ch8/ch9）：每列首卡对齐第二行，纯分叉列跳过；⑤ **分叉组对称**（拉直后）：每组按 code 序重排到父车道两侧（n=2 → ±0.5 紧挨、n=3 → -1/0/+1，组中心对齐父车道；IsBranch 终局叠卡不计入组内间距）；⑥ **分支延续传播**：1:1 链对齐父车道、链式多遍传导——**没有汇流的分支整条链保持自己车道水平**（如 ch8 的 09→10→11 上道、12→13→14→15 下道）；⑦ **章 9 特调**：13A 占主道、追忆链组中卡与 13A 对齐（组内 = 13A-1/13A/13A+1）、B 分支链（13B/14B/15B）第四行水平、14A 及其下游与 13A 同道。**兜底章**：非 BE 子树围绕父车道按序展开；同列卡片间距不足 1 整行时依次下推。

**用户拍板的形态要求**（算法设计目标）：同列多卡按编号由上到下；短支（分叉后立即汇合）两条线居中紧挨对称、不拉成两栏；相邻列行数不同时自然错位半行（2 卡列 ±0.5 与 1/3 卡列整行位错开，如 ch4 的 02/03 组/04 组）；没有汇流的分支整条链沿自己车道水平直行（分线路形态）；汇合连线相邻列直接斜线、跨列异车道水平出走+45° 折入；终局/BE 卡挂父下方不占道。

**泛化与维护**：步骤 ①-⑥ 全部结构驱动，解包新数据/新章自动生效。步骤 ⑦ 是章级特调（写死卡名，仅表 ch9）——这版数据重提取不受影响；游戏新章若出现同类结构（追忆链组、A/B 双线），需按结构判定泛化或按需添加特调。主链拉直的章名单（当前 ch8/ch9）同理按需扩展。

**前端消费**：`features/topo/LineCanvas.tsx`（共用画布，主线页与线路图页复用）；主线选章页 `/mainline?chapter=N`，线路图页 `/graph?map=mainline`。

### 4.12 活动期次对照表（`catalog/activity-themes.json`）

活动期次的卡面横幅与逐篇插图：**期次号与游戏内活动主题 id 没有推导关系**（第 1 期 11100、第 2 期 20101、第 3 期又回到 10104），写死在查看器里一有游戏更新就错，所以对照关系由生产侧从游戏的两张表读出后随包分发。

```ts
export interface ActivityThemeDoc { themes: ActivityTheme[] }

export interface ActivityTheme {
  period: number;                 // 期次号（与篇目 id STev_XX_YY 的 XX 一致）
  themeId: string;                // 活动主题 id（ActivityTheme.11100）
  banner?: string;                // 卡面横幅（ep_event_11100_banner）
  background?: string;            // 活动背景（ep_event_11100_bg）
  icon?: string;                  // 活动图标（ep_event_11100_icon）
  titleLogo?: string;             // 活动标题字（zs_11100_title_logo_lang）
  stories?: Record<string, string>; // 篇目 id（小写）→ 逐篇插图（stev_01_01 → ep_event01_01）
}
```

**来源**：游戏内 `ActivityStory`（一行一条活动剧情：脚本 id `STev_01_01` + 逐篇插图 `Icon/ActivityStory/ep_event01_01`，行 id 前 5 位即主题 id）与 `ActivityStoryChapter`（一行一期活动：`Icon/ActivityReview/ep_event_<主题id>_banner` / `_bg` / `_icon` / `zs_<主题id>_title_logo_lang`）。两表按主题 id 连接，期次号取自脚本 id。

**生产实现**：`nova-archive-data` 的 `src/parse/activity-themes.ts`（表在解包数据的哈希 bin 里，靠行内键前缀识别表名）；`npm run refresh:activity` 可只刷新这一张表。**消费方**：`useActivityThemes()`（`core/queries/useLibrary.ts`）→ `story-groups.ts` 的 `eventBanner`（期次 → 卡面图）与 `withPreview`（篇目 → 逐篇图）。数据包无此表时活动期次不出图，不报错。

---

## 5. 数据生成管线（供你构建数据库）

```mermaid
flowchart LR
  A[lua.arcx 解出的 AVG lua] --> B[stories/*.json 无损命令流]
  A5[tmp_avgcmddefine.lua] --> E[schema/commands.json]
  A6[tmp_paramoption.lua] --> E2[schema/option-sets.json]
  A4[avgcharacter.lua] --> D[speakers.json 仅取 id→name]
  A7[AvgContacts.lua] --> F[contacts.json]
  C[data/language/zh_cn] --> G[text/zh-CN/*.json]
  B & G --> H[catalog/collections.json 归组]
  B --> I[entry 判定: phone/avg/bubble...]
  B --> J[meta: 出场说话人/场景卡/跨篇跳转]
  G --> H
  F --> K[HeartlinkCatalog 运行期派生]
  B & D & E & F & G --> L[diagnostics.json]
```

**建议构建步骤**（数据侧脚本，不属软件仓库）：
1. `build-stories`：扫描 AVG lua（或已解码 JSON）→ `stories/{id}.json`（无损）+ `stories/index.json`。
2. `build-schema`：解析 `AvgCmdDefine`/`paramoption`（**十进制转义字节→中文**）→ `schema/*.json`。
3. `build-speakers`：从 `avgcharacter` **只取 `id → name`** → `speakers.json`（丢弃名牌色/立绘复用等）。
3b. `build-avg-character`：从 `avgcharacter` 取**全量字段**（`id/name/surfix/name_bg_color/reuse/ver`，`\ddd` 转义还原）→ `avg-character.json`（映射页专用，可选）。
4. `build-contacts`：解析 `AvgContacts.lua` → `contacts.json`（**只取简中一列**的 name/signature/landmark；区分 `kind: character|group`）。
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
| `avgcharacter.json` | `speakers.json` | **只取 `id → name`**；其余字段（名牌色/立绘复用/头像）丢弃 |
| `avgcharacter.json` | `avg-character.json` | 映射页用：**全量字段** `id/name/surfix/name_bg_color/reuse/ver`（可选包） |
| `AvgContacts.lua` | `contacts.json` | 手机联系人 + 群聊；**只取简中** name/signature/landmark |
| `data/language/zh_cn/*.json` | `text/zh-CN/*.json` | 扁平键原样 |
| `bin/story.bytes`（protobuf，§2.5） | `catalog/mainline-topo.json` | 线格式解析 → 章节/关卡/父子链/时间键 |
| `bin/chat.bytes`（protobuf，§2.5） | pm 篇目 `meta.contactId` | pm → 手机联系人权威映射 |
| `story.json` / `storychapter.json` / `storyset*` | `catalog/collections.json` | 章节/话/集标题 |
| 游戏安装目录资源 | `assets/asset-map.json` | 用户自备，id 不透明 |
| `pm*` 剧本 | `stories/pm*.json`（`entry:"phone"`） | 心链视图即其播放形态 |

---

## 7. 已确认决策（本轮收敛）

| # | 事项 | 结论 |
|---|---|---|
| 1 | 指令 schema 位置 | **随数据包携带**（schema 是结构定义、非游戏内容数据，合规） |
| 2 | 心链数据来源 | **就是 pm 剧本**；不设独立数据集，心链为 `entry:"phone"` 的播放视图；姓名/签名/地标取自 `AvgContacts` |
| 3 | 数据范围 | **只做剧情相关**；不做图鉴/数值/养成类（CG 图鉴、秘纹、词典、成就、怪物、物品、命运卡、好感奖励等一律不纳入） |
| 4 | 数值类 protobuf 表 | 不纳入 |
| 5 | 多版本数据（CBT2 等） | 属数据不属模型；模型与来源解耦，任意版本只是另一个数据包 |
| 6 | 说话人 | **纯文本站 → 无注册表、无角色实体**；只保留一张扁平 **说话人名字表** `speakers.json`（`id → name`）+ 主角名占位配置。名牌色/立绘/头像/表情/皮肤一律不要 |
| 7 | 角色原表 | 映射页需要完整角色映射 → 额外落 **`avg-character.json`**（全量字段，可选包）；**章节映射不落盘**，由目录树 + 章节文本表在前端运行期派生 |

**仍需你提供**：游戏原始 UI 截图（主菜单 / 剧情播放含选项 / 章节选单 / **手机心链界面**）+ 游戏字体。其余无阻塞。
