# 视觉规格表（ui-spec）

> **视觉规格的唯一权威**。文档索引见 [`README.md`](./README.md)；项目定位见 [`overview.md`](./overview.md)；
> 数据包与解析语义见 [`data-model.md`](./data-model.md)、[`parser.md`](../../nova-archive-data/docs/parser.md)；项目状态见 [`progress.md`](./progress.md)。

> 取样来源：2026-10-09 游戏截图 ×6。实现落点：`src/index.css`（令牌）+ `src/core/ui/primitives/*`。
> 本表保证「还原有据可查」：每个令牌都能对应到截图；后续新截图继续追加条目。

## 1. 全局

| 项 | 规格 | 落点 |
|---|---|---|
| 字体 | 常规正文 = 系统字体链（system-ui → 中文回退）；**粗体族**（`font-bold`(700)、`font-semibold`(600)、`b`/`strong`）= **MiSans**（游戏内同款，小米开源，SIL OFL）。`font-medium`(500) 等常规层级仍走系统字体。字体走 CDN 而非系统安装（镜像源在设置页切换） | `--font-ui` / `--font-story`（常规）、`MiSans`（粗体） |
| 圆角 | 白卡片 ≈10px；胶囊（按钮/选项卡/选中项）全圆；手机外框 ≈36px | `--radius-game/pill/phone` |
| 阴影 | 浅蓝调柔和投影（卡片）/ 更重的弹层投影 | `--shadow-game/pop` |
| 页面底 | 深蓝 → 浅蓝对角渐变 + 星点/圆形装饰 | `body` 渐变 |
| 文字体系 | 浅底上用深蓝字（非纯黑）：正文 #1e3f8f、标题 #16346f、次要 #5f7bb8 | `--color-ss-ink*` |

## 2. 色板令牌 ↔ 截图对照

| 令牌 | 值 | 来源截图 / 元素 |
|---|---|---|
| `ss-primary` | #3F6FD6 | 图1 发送气泡 / 选中联系人 / 蓝旗标 |
| `ss-primary-deep` | #2B55B8 | 图1 通讯 Tab 深蓝底 / 旗标深端 |
| `ss-primary-ink` | #21418C | 图1 联系人名字深蓝 / 图5 表单标签 |
| `ss-cyan` → `ss-cyan-deep` | #27CFE2 → #14A9C9 | 图3 记录弹窗标题栏 / 图2 战斗卡渐变 |
| `ss-gold` | #F7C948 | 图4 星级 / 图2 终局卡金框 / 图5 好感进度条 |
| `ss-pink` | #F26D9D | 图1 未读角标 / 图5 萍水相逢徽章 |
| `ss-p-aur/ana/cha` | #F5A54A / #4A8FE0 / #A97AE8 | 图2 性格环 直觉/分析/混沌 |
| `ss-card` / `ss-card-border` | #FFFFFF / #D3E2F6 | 图2/4/6 白卡与描边 |
| `ss-tint` / `ss-tint-deep` | #EEF4FC / #DCE9FA | 图1 手机内浅蓝底 / 图6 高亮卡 |
| `ss-deep` / `ss-deep-2` | #1D3A80 / #2B4F9E | 图2 页面深端 / 图6 底部深蓝条 |

## 3. 截图 → 组件映射

| 截图 | 内容 | 已实现组件（primitives/） |
|---|---|---|
| 图1 | 心链手机：通讯录 + 聊天 | `PhoneFrame`、`ContactRow`、`ChatBubble` |
| 图2 | 主线剧情拓扑：时间轴 + 节点卡 + 性格环 | `TimePill`、`TopoNode`（story/battle/final）；布局与性格环在 Phase 3 |
| 图3 | 记录弹窗 | `RecordDialog` |
| 图4 | 旅人百科：侧栏 + 搜索 + 内容卡 | 令牌级还原；组件随图鉴模块（暂缓） |
| 图5 | 旅人默契：Pill 选项卡 + 表单卡 | `PillTabs`；档案卡随角色档案（暂缓） |
| 图6 | 任务页 | 令牌级还原；不属本工具范围 |

另实现跨页通用的 `PageBanner`（页首标题条，见 §12.7）。

## 4. 待补

- ~~游戏字体文件（当前系统黑体替代）~~ → 已定：粗体族接 MiSans 网页字体（jsDelivr，见 §7 引用块）；剩余只在「上游包升级」时改 `MISANS_PACKAGE_VERSION`
- 手机底部 Tab（通讯/邀约/邮寄）：**产品决定不做**（本项目只有「通讯」有对应数据，不做无功能的装饰栏）
- 头像/立绘资源到位后，`ContactRow`/`ChatBubble` 的色块占位换成真实图
- 拓扑图连线样式（浅蓝细线 + 圆点节点，Phase 3 与 DAG 布局一起实现）

## 5. 第二批截图（imgs/ 共 20 张）→ 组件映射补充

| 截图（时间戳） | 内容 | 组件落点 |
|---|---|---|
| 21-46-37 | **场景时间地点过场**：左下深蓝平行四边形 + 青色时间片 + 大字日期 + 📍地点 | `SceneHeadingCard`（Phase 1 阅读器直接使用） |
| 21-41-27 | **短信选项面板**：深蓝容器 + 纵向堆叠**白色**选项条（深藏青粗体居中字）；上方蓝色「…」思考气泡 | `PhoneChoicePanel`、`TypingBubble` |
| 21-40-35 / 21-41-01 | 心链聊天细节：气泡为**无尾巴的大圆角矩形**、连续同发送者只有最后一条带头像、「正在输入」蓝底三点中间态、右端「列表」描边胶囊 | `ChatBubble`（`tail=false`）、`TypingBubble`、`ChatHeader` |
| 20-50-40 | 材料合成：侧栏选中=深蓝斜切旗标 / 未选=白胶囊；青色分节条「消耗材料」；计数胶囊；青色大按钮 | `SideTabs`、`SectionBar`、`Chip` |
| 20-52-21 | **章节海报卡**：大编号 + 章名白旗标 + ✦标题条 + 副题深蓝胶囊；锁定态遮罩 | `StoryCard`（档案库篇章卡直接使用） |
| 20-52-17 | 剧情首页：大横幅卡（左下蓝丝带标题）+ 缩略卡 + 彩色丝带标签（主线进度/继续阅读/最新推出） | 首页/档案库信息架构参考，组件随 Phase 1 |
| 20-50-46 | 成就页：顶部横向 Tab（选中=深蓝旗标）；白色成就行卡 + 青色进度条 | 进度条样式归档；组件暂缓 |
| 20-51-05 | 旅人列表：稀有度色边卡 + 左上元素钻 + 右上角色 tag；顶部青色主胶囊 + 白胶囊工具钮 | 卡片网格样式归档 |
| 20-51-15 / 20-51-29 | 任务：里程碑进度条（青色 + 打勾节点）；置灰已完成卡；底部斜切旗标 Tab | 样式归档 |
| 20-52-59 / 20-53-09 | 秘纹唱片：附录/乐曲双胶囊切换；曲目白卡（选中青字 + ♪时长）；青色进度条 + 圆形播放钮；属性分节条 + 白色属性行 | 音频播放控件样式归档（播放器 BGM 可用） |
| 20-50-55 | 游戏内手机主界面：彩色渐变功能卡网格 | Phase 2 心链首页可选风格 |

## 6. 设计语言规律（从全部 20 张归纳）

1. **选中态 = 深蓝斜切旗标**（-8°~-10° skew），未选中 = 白胶囊；两种 Tab（侧栏/横排/底部）共用此规律。
2. **青色渐变条**专用于「分节标题」与「进行中进度」；深蓝旗标专用于「页面/分组标题」。
3. 卡片一律白底 + 浅蓝描边 + 浅蓝柔投影；强调内容用深蓝加粗，绝不纯黑。
4. 数字/编号用大号加粗白字 + 阴影（章节号、日期、等级）。
5. 图钉/定位符（📍）是全站标题装饰；✦ 四角星用于条目前缀与装饰角。
6. 心链对话：收到=白底、发出=蓝底，均为**无尾巴的大圆角矩形**（18px，`rounded-bubble`）；
   连续同发送者的消息按 run 分组，只有最后一条显示头像；「正在输入」=蓝色圆角方块三点。
   `ChatBubble` 仍保留可选 `tail`（默认 true）供其他页面使用，心链显式传 `tail={false}`。

## 7. 修正记录（对照游戏特写）

- **拓扑节点**（对照 01B/BT03 特写重做）：白卡=剧情（大号加粗编号 + 蓝色文档图标 + 深蓝标题）、
  青渐变卡=战斗（白字 + 交叉剑图标）；两态右侧均为**贴右缘的双层填充雪佛龙**（方向暗示），
  编号左对齐、标题在下一行；连接线为细亮线 + **两端圆珠**；特殊/终局节点样式按需求移除。
- **页首**（对照 📍主线剧情 特写重做）：三件套坐在同一条深蓝圆角底条上；主页钮为深蓝底白图标；
  旗标为左亮右深渐变 + 右侧外凸缎带尾；左上角缀四角星。
- **心链手机**（对照 21-41-27 / 21-40-35 / 21-41-01 实机特写重做）：通讯标题栏=浅蓝底深藏青字 +
  右侧淡水印；联系人行=圆角矩形卡（列表为连续浅蓝底 + 白色细分隔线）、选中=**浅蓝紫渐变底**
  （#7aa8ee → #4d7fd4，比主色淡）且**文字仍深藏青**、
  头像左上角=游戏原生的「正在聊天」**橙色圆形三点**标记（只给当前会话那一行）/ 其余行=章数徽章
  （蓝色圆角方块；游戏原生为未读红「!」，本项目无未读数据故不用）；选中行**预览文字转浅色**（名字仍深藏青）；
  游戏实机另有底部 通讯/邀约/邮寄 Tab，本项目不做；聊天头=头像（`size-bubble-avatar`，50px，
  与列表行、聊天气泡**同尺寸**）+ 名字 + 副行「个性签名 · 📍角色位置」+ 右端「话题 N」
  描边胶囊（点击展开**话题菜单**；实机头像左下角另有绿色认证勾，**用户要求去掉，本项目不画**）；
  选项面板=深蓝容器 + **白色条目深字**（文字 `font-semibold`，不是 `font-bold`——实机观感偏中等，
  用 700 会显得过重，用户已指定 600），条目实机 **443×47**、间距 12、容器内距 10/描边 2，
  **面板从左侧头像列右边起、与上方气泡左对齐**（不贴在选项里的那枚头像上，也不压过去）；
  右侧另挂一枚**玩家头像**（与面板底边对齐，不在面板框内）；气泡=无尾巴大圆角矩形 + 头像按发送者 run 分组；
  等待操作时按下一条消息的发送方在左/右显示「正在输入」蓝底三点气泡（`TypingBubble`）。

> **头像档位（S / XL）**：enead 的头像每角色有多档，`head_{id}01_S` 是 **208×208 正圆**头像（游戏内聊天用的就是这一档），
> `head_{id}01_XL` 是 **290×372 矩形立绘**——直接塞进圆形会裁偏、还有背景。所以 `avgHead()` 主选 S。
> 但实测 84 个联系人里 **112 只有 XL、131/138 只有 S**，故 `ChatAvatar` 支持 `fallbackUrl`（S 404 时自动换 XL），
> resolver 侧由 `avgHeadFallback()` 提供兜底地址；两档都没有才回退渐变色块。

> **选项条高度**：实机条目 47px，但**同图内单行气泡实测 48–49px**，即游戏里选项本就比气泡略矮（≈0.96）。
> 本项目单行气泡 = `text-bubble` 16px×1.2 + `py-3`×2 ≈ 43px，若照抄 47px 会反过来高过气泡（用户已实测反馈「选项过高」）。
> 故 `h-choice` 取 **41px**（43.2 × 0.96 ≈ 41.5）。

> **选完选项不再画第二条气泡（重要）**：选项条上的文字只是**面板按钮的标签**，玩家真正「发出去的那条消息」
> 是所选分支里的第一条命令。实测 596 篇剧本共 342 个 `SetPhoneMsgChoiceBegin`、743 个分支：
> 741 个分支首条就是玩家侧 `SetPhoneMsg`（615 条与选项文案逐字相同，其余是同义的另一句，
> 如选项「惊恐」→ 实际发 `emoji_surprise_a`），另有 2 个空分支。
> 早期实现把「已选的选项」也渲染成一条蓝气泡，于是点一次选项冒出**两条一模一样的消息**（用户 m02952 报的症状）。
> 现在 `choice` beat 选定后渲染 `null`，由分支内容负责出气泡。
> 注意 `msgSide()` 仍把已选 choice 记为 `mine`——它参与**头像分段**（表示「换人说话」），
> 但不画气泡；这样分支里那条真实玩家消息才会被判为段末、正常带上头像。
> 兜底：唯一 2 个空分支（`stev_03_01.json:285`、`stev_03_06.json:25`，结构是 Begin→JumpTo→End
> 紧接对方的复述）仍把标签画成气泡，否则玩家点完选项毫无反应。

> **MiSans 从 CDN 加载（不随仓库分发）**：字体文件是 **SIL OFL**，可以分发，但上游
> `github.com/dsrkafuu/misans` 已经把每档字重切成 **56 个 woff2 分片**（靠 `unicode-range`
> 只下用到的字），自己塞进仓库要么丢分片（一次拉几 MB）要么得抄 56 条 `@font-face`。
> 所以直接引它的 CSS：`https://{mirror}/npm/misans@5.0.0/lib/Normal/MiSans-{Demibold|Bold}.min.css`
> （只引粗体族要的两档，Demibold=600、Bold=700），再由 `src/index.css` 末尾的
> `font-family: 'MiSans', var(--font-ui)` 接管 `b` / `strong` / `.font-semibold` / `.font-bold`。
> - 注入逻辑 `src/core/fonts/misans.ts`（`applyMiSansMirror`，幂等，切源时**先删后建**——
>   改 `href` 会让新旧两份 `@font-face` 短暂并存，字重可能被旧规则抢先命中）；
> - 镜像清单 `src/core/fonts/mirrors.ts`（**唯一事实来源**，`vite.config.ts` 的 workbox
>   运行时缓存也 import 它，避免域名两处漂移）：`fastly.jsdelivr.net`（默认）/
>   `testingcf.jsdelivr.net` / `cdn.jsdelivr.net` / `cdn.jsdmirror.com` / `cdn.jsdmirror.cn`，
>   五者域名本身就是设置页下拉框的显示文案（用户要求不缩写）；
> - 断网可用性：`vite.config.ts` 给 `.woff2` / `.css` 加了 `nova-fonts` 的 **CacheFirst**
>   （256 条 / 365 天）。上游虽有 `immutable` 的一年 HTTP 头，但那只覆盖 HTTP 缓存，
>   离线或用户清缓存后仍会掉回系统字体；
>   ⚠️ 这条 `urlPattern` **必须写成 `RegExp`**，不能写成引用外层常量的函数：
>   vite-plugin-pwa 是把函数 `toString()` 后原样塞进 `sw.js` 的，函数体里引用的
>   `MISANS_MIRRORS` 在 SW 作用域不存在 → `ReferenceError` → 整条规则静默不生效
>   （已实测踩过一次，改用正则后 `nova-fonts` 才真正落库）；
> - **降级**：CSS 拿不到就 `font-display: swap` 保持系统字体，不影响阅读。

> **聊天头副行的定位针不能省**：位置信息虽然并进了签名行（少一行高度），但「位置」前必须保留
> `PinIcon`（`src/core/ui/primitives/pin-icon.tsx`，与 `PageBanner` / `RecordDialog` 共用的同一个原语，
> 尺寸 `size-3`）。去掉图标后「已读不回是犯罪·幸运绿洲号车顶」会读成一句连贯的小字，
> 分不出后半截是地点（用户已反馈「图标不能丢，不然分不清」）。
> 数据实测：28 个联系人里 24 个签名与位置都有、4 个只有签名、0 个只有位置；代码仍兼容「只有位置」。

> **机身宽度（重要）**：游戏里**右侧聊天区不在手机机身内**——左侧机身 437px 只装「通讯」列表，
> 聊天面板浮在背景上、不受 437px 约束（实机聊天正文起于 x≈659，选项容器横跨 x≈654–1122）。
> 本项目把两者都画成 `PhoneFrame`，故聊天档位按**内容反推**：
> 机身宽 − 116（描边 28 + 内距 24 + 滚动条 6 + 头像 50 + 间距 8）= 白条宽，
> 实机 443px 白条**会宽过机身**（因为实机白条本就跨出机身），本项目不照抄，
> 而是让面板让开左侧头像列：**聊天机身 559px → 白条 367px**，列表机身 375px，缩放系数 `--ss-fit: 1`（1:1）。
> 让位实现：待选分支的包裹 div 加 `paddingLeft: calc(var(--spacing-bubble-avatar) + 0.5rem)`（头像 50 + 间距 8）。
> 落点：`src/index.css` 的 `w-ss-phone-chat` / `w-ss-phone-list` / `border-phone-pad` / `h-choice`。

> **机身高度**：两台机身**顶边、底边都齐平**，且**不靠硬编码凑**——
> 左列机身固有高度为 0，内容全部装在内层 `absolute inset-0` 里，再由外层 flex 容器
> `items-stretch` 把它拉到与右侧聊天机身同高（聊天滚动区取 `min(35rem, 100vh − 21.75rem)`，
> 21.75rem = 导航 56 + 页标题 40 + 聊天头 67 + 控制条 32 + 外部内距/页脚）。
> 不这么做的后果都实测过：给列表滚动区写死 `+54px`，聊天头一改行数（地标并入签名行）
> 就立刻差 14px；而若让 `flex-1` 子项参与高度自适应、又不把内容绝对定位，
> 列表条目会把整台机身撑到 **2919px**。
> 未选中会话时聊天列不渲染、没有可对齐的对象，左列回落为固定高 `calc(min(35rem,100vh−21.75rem)+112px)`。
> **注意**：`border-phone-pad` 必须在 `src/lib/cn.ts` 的 tailwind-merge 里登记为 `border-w`，
> 否则会被 `border-ss-deep` 当成 border-color 冲突而**静默删掉**（曾导致左侧机身边框消失）。
- **心链话题导航**（用户拍板）：**话题 = 篇目内的 SetGroupId 分组**（界面里的「··· 话题 N ···」），
  菜单一个选项就是一个话题（「话题 N + pm 来源 + 该话题第一句」）；**一次只放一个话题**——
  选中即把命令流按话题切片喂给播放器，播到段末结束，**不自动续下一个话题**；点聊天区翻下一条（默认暂停，
  ▶ 仍可自动播放）。话题读完处显示「— 完 —」并在下方给一个直达入口按钮
  **「下一个话题 N ›」**（主色胶囊，`font-semibold` —— 与选项条目同档，不要用 700）。
  页面右上角另有描边 ⏻ 电源键（点击返回首页）。

## 8. 参考站（stellasora-archive）信息架构与交互模式（2026-10-10 截图 ×7）

> 只借鉴**结构与交互**，视觉仍按游戏截图语言实现。标注【采纳】的进入对应 Phase。

### 8.1 首页
- 顶栏：品牌 + 9 大类平铺导航 + 明暗切换。【采纳】我们的顶栏已有；明暗切换暂缓。
- **Bento 九宫格**：每类一卡，卡顶部 5px 类型色带 + 标题 + 一句话说明 + 底部「篇数 →」；
  九类各有专属主题色（主线天蓝/角色粉/活动青/唱片紫/故事集橙/NPC 紫/序章蓝/战斗红/委托绿）。
  【采纳 Phase 1】档案库首页按此结构，类型色映射到我们的 CollectionKind。
- 最近更新卡（日期胶囊 + 摘要）。【可选】数据包 diagnostics 可驱动。

### 8.2 章节/拓扑页
- 面包屑（首页›主线剧情›第一章）。【采纳 Phase 1】
- H1 + 元信息行（星塔历·节点数·已开放·战斗数）。【采纳】数据可由 collections 统计。
- **章节选择胶囊 + 编号锚点 chips**（01 02 … BT01 … 08A 09 10）。【采纳】
- 拓扑画布：网格纸底纹 + 水平滚动；**节点=白卡 + 左侧 4px 类型色条**，编号粗体 + 标题 +
  右下状态标签（剧情/战斗）+ 部分节点带时间片；连线细线；底部图例说明条。
  【采纳 Phase 3，替换我此前的深蓝画布方案：画布用浅色网格纸 + 游戏蓝节点】
- 未开放节点：灰白底/虚线占位 + 图例解释，不泄露内容。【采纳】

### 8.3 篇章阅读页（最重要）
- **三段式结构**：① 关卡信息（KV 表，代码值用 mono 小胶囊）② 官方跳过概要（左侧色条引用块）
  ③ 逐句台词。【采纳 Phase 1 阅读页布局】
- **「记录」牌板**：青色标题栏（📍记录 + ✕）+ 灰底 + 白色圆角台词卡纵向堆叠；
  场景转场=居中白色圆角条「场景·地点·月 日 · 时间」。【采纳】对应我们的 `RecordDialog`，
  需把台词卡改为纵向白卡堆叠（而非左右气泡）。
- 旁白行：无说话人名，纯文本卡。【采纳】
- **玩家选择**：提示语（左色条）+ 选项白卡列表，每项右侧徽章「跳回选项 ↑ / 跳跃分支 ↓」
  **可点击跳转**；合流处有「分支「xx」↓」标签。【采纳 Phase 3，回放定位用命令 idx】
- 战斗页：气泡对白按「战斗阶段 N」分节（红色左条小标），说话人带角色名小 chip。【采纳 Phase 1】

### 8.4 故事集列表页
- **手风琴分集卡**：白卡 + 左侧家族色条 + 标题 + 「N 集」斜切角徽章 + 展开箭头；
  展开后小节行（话名 — 右对齐「N 句」）；工具栏「收录 X 个分集 · 共 Y 篇 · 待开放 Z」+
  全部展开/收起。【采纳 Phase 1，用于角色剧情/故事集分组浏览】
- 搜索框常驻列表页顶部。【采纳 Phase 3】

### 8.5 通用
- 面包屑、锚点跳转、:target 高亮闪一下动画。【采纳】
- 锁定占位统一模式：虚线边框 + 灰字 + 说明行。【采纳】

- 解析产物为节点树（text/br/ruby/size/color/align/ph），渲染与纯文本（plainOfRaw）共用。
- beats 层保留**原始标记文本**，资源名/空句判定用 bareText（剥离后判空）。
- ADV 播放器按需求暂缓（解释器代码保留于 core/player，未来可复用）；阅读页当前为纯全文模式。

## 9. 魔术字 / 占位符解析

> **已迁至 [`parser.md`](../../nova-archive-data/docs/parser.md) §7**（解析层权威，含 `==SEXn==` 代词语义与注音定位规则）。本处不再重复维护。
>
> 映射页「魔术字」Tab（`src/features/mapping/markup-data.ts`）是同一套语义的**可查表**版本：逐条列出引擎标记、引擎含义与本项目处理方式。

## 10. 素材政策（ennead 源）

**原则：游戏素材一律不入仓库**，运行时从素材 API 拉取。

- 统一源：`https://api.ennead.cc/stella/assets/{friendlyName}.png`（`src/core/assets/cdn.ts` 的 `enneadAssetUrl`）。
- API 无列表端点 → **存在性校验靠静态清单** `src/core/assets/catalog.ts`；素材源更新时需手动重新生成该文件。
- 解析入口：`src/core/assets/useAssets.ts`（头像 / 表情 / 预览图 / 章节图）；组件经 `useAssetResolver()` 消费。
- **取不到素材一律降级**：头像回退渐变、无图不渲染，不留透明窟窿。

| 用途 | friendlyName 推导 | 落点 |
|---|---|---|
| 角色头像 / 聊天头像 | `speakers.json` key（`avg1_103`）→ 立绘命名规则 | `ContactRow`、`ChatBubble`、`ChatHeader` |
| 表情 / 贴纸消息 | `SetPhoneMsg` 资源名字段 → `avgphoneemojimsg` / `avgphoneimagemsg` | `HeartlinkPage`、`ReaderPage`、`PlayMode`（裸图，无气泡） |

> **表情包不套气泡**：素材本身是 160×160 的**带透明圆角的完整贴图**（四角 alpha=0，边缘 100% 透明），
> 它就是那条消息的全部内容。早期实现给它加 `bg-white rounded-game p-1 shadow-game`，
> 等于在贴图外面又包了一层白卡片，看着像"图片附件"而不是"发了个表情"。
> 现改为裸 `<img>`，只保留极轻的 `drop-shadow`（贴纸浮在浅蓝聊天底上需要一点分离感）。
> 无图降级时的 `［表情］` 文字占位仍用气泡样式（它确实是一条文字消息）。
| 关卡预览图（tooltip） | `storychapter` 表字段 → `banner_avg_chapter*.png`（09-01-d 特用 `chapter9_ed`） | `LineCanvas` 的 `NodeTooltip` → `StoryTooltip` |
| 选章海报卡章节图 | 同上（特别篇自动 `6x5`） | `MainlinePage` `StoryCard` |

**两次架构变迁的结论**（详见 `archive/proposal-*.md`）：
1. ss-assets + jsDelivr 多镜像方案 → 已由 `2a8da3d8` 迁移至 ennead，索引/镜像机制移除。
2. 心链手机界面精灵化（九宫格 `m_Border` 拉伸）→ 已由 `ad212cc` 整体回退为纯 CSS 画法；气泡/正在输入/选项条的 CSS 规格见本文 §6-§7。

## 11. 工程约束（踩过的坑）

1. **自定义圆角/字号令牌必须在 `src/lib/cn.ts` 用 `extendTailwindMerge` 登记**（`rounded`、`text` 等 classGroup）。
   否则 `rounded-card` 等自定义令牌不被 tailwind-merge 判为同组，`rounded-[3px]` 之类覆盖会**静默失效**。
   同理自定义的 `border-phone-pad` 必须登记进 `border-w`，否则会被 `border-ss-deep` 当 border-color 冲突删掉。
2. Tailwind v4 无 `text-10px` 这类默认 utility，小字号必须在 `@theme` 里定义令牌（`--text-10px`）。
3. 注音空体 `<r=x></r>` 用 `.ss-ruby-empty`（`height: 1lh; vertical-align: bottom`）上浮，勿用 0 高 inline-block。
4. 每加/改一个令牌，同步更新本文 §1/§2 表格，保证「还原有据可查」。
5. **`vite-plugin-pwa` 的 `urlPattern` 不能用引用外层变量的函数**：插件对函数做 `toString()` 后
   原样写进 `sw.js`，任何闭包变量在 SW 里都不存在（`ReferenceError` 被 workbox 吞掉，规则静默失效）。
   需要动态域名清单时用 `new RegExp(...)` 在构建期拼好。

## 12. 全站外壳（产品自定，非游戏还原）

前 11 节都是「跟游戏截图对齐」的还原规格；**外壳（顶栏 / 页脚）是产品自定件**，游戏里没有对应界面，
故不受"不近似自创"约束，但要遵守 §1 的配色令牌与本文的通用密度原则。

### 12.1 为什么改成外壳

原顶栏把 9 个入口平铺成一行白底胶囊，问题有二：
1. **视觉噪音**：9 个实心高亮块并排，主次不分，选中态被淹没。
2. **窄屏失效**：`flex` 不换行，1024px 以下挤成一条，768px 以下溢出。

### 12.2 断点分档（三档）

| 档位 | 宽度 | 一级可见 | 收进 `⋯` | 收进 `☰` |
|---|---|---|---|---|
| lg | ≥1024px | 6 项全展开（首页/档案库/心链/主线/线路图/搜索） | 映射 / 风格 / 设置 | — |
| md | 768–1023px | 3 项（首页/档案库/心链） | 主线/线路图/搜索/映射/风格/设置 | — |
| sm | <768px | — | — | 全部 10 项 |

- 槽位由 `src/app/nav-items.ts` 的 `LG_SLOT` / `MD_SLOT` 派生，**不是两份手写列表**：
  `MD_SLOT.primary` 取 `tier === 'primary' && keepOnTablet === true`，两档并集都恰好等于全部 10 项。
- 新增页面只需往 `NAV_ITEMS` 加一条并标 `tier`（平板是否常驻再加 `keepOnTablet`），两档自动跟随。

### 12.3 选中态：底部青色下划线

`after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-pill after:bg-ss-cyan`

不用实心胶囊的理由：9 项并排时每块都是高饱和底，眼睛无法定位"我在哪"；细下划线只占色不占地，
与顶栏 `border-b` 形成同一条视觉基线。`inset-x-2` 让线比文字略窄，避免与相邻项粘成一条。

### 12.4 三段式顶栏

```
[品牌区 border-r] [导航带 flex-1] [状态点 + ⋯]
```

- 品牌区 `Sparkle` + 「星塔档案 / NOVA ARCHIVE」，`border-r border-white/10` 与导航分组。
- 导航带 `flex-1`，溢出菜单贴右，保证窄屏时先压缩导航间距而非顶破容器。
- 状态点四态（`ready` 绿 / `loading` 琥珀 / `error` 红 / `idle` 灰），点击跳 `/settings`；
  只作状态指示，不做数据源切换入口（切换在设置页）。
- 顶栏 `sticky top-0 z-30`；溢出面板 `z-40`；移动抽屉 `z-40` —— **层级必须保持该次序**，
  否则下拉面板会被 `main` 内的定位元素盖住。

### 12.5 页脚

`border-t border-white/10 px-4 py-3 text-center text-10px leading-relaxed text-white/45`

非官方声明 + 版权归属，`sm` 以下自动隐藏中间的 `·` 分隔符避免折行成两截。

### 12.6 边界

本节的改动范围**只有 `src/app/AppShell.tsx`、`src/app/SiteNav.tsx`、`src/app/nav-items.ts`**。
`main` 的 `mx-auto w-full max-w-6xl flex-1 px-4 py-6` 是页面内容的既定容器宽度
（`GraphPage` 全宽画布依赖它），**不随外壳改版调整**；页面内部布局一律不在此节范围。

### 12.7 页首标题条 `PageBanner`（`src/core/ui/primitives/page-banner.tsx`）

**这是产品自定件，不是游戏还原件**（旧版注释写的「对照游戏特写」已不成立）。

| | 旧版（第 2 版） | 新版（第 3 版） |
|---|---|---|
| 容器 | `bg-ss-deep` 深蓝圆角条 + `shadow-pop` | 无底色，一行 `flex-wrap` |
| 返回 | 白底蓝图标圆钮 `size-11` | 描边浅色钮 `size-8` |
| 主页 | 深蓝方钮 `size-11` | **移除** |
| 标题 | 蓝渐变旗标 `text-base font-bold` + `text-white` | 透明旗标 + `text-white` + `text-ss-cyan` 定位针 |
| 缎带尾 | `fill-ss-primary-deep`，`h-11 w-3` | `fill-ss-cyan/70`，`h-7 w-2.5` |
| 装饰 | 左上角四角星 `absolute` | **移除** |
| 扩展槽 | `children`（插在标题与主页钮之间） | `actions`（`ml-auto` 靠右） + `description`（独占一行） |

**为什么去掉深蓝色块**：顶栏是 `bg-ss-deep/85`，页头若也是 `bg-ss-deep`，两者在页顶连成一片深蓝，
既看不出层次，也吃掉了「内容从这里开始」的信号。旧版靠 `shadow-pop` 强行分离，
代价是页首多一个重盒子，与下方白卡的轻盈语言相反。

**为什么去掉「主页」钮**：顶栏品牌区已是全站回首页入口（§12.4）。页首再放一个属于重复入口，
且旧版把它画成与返回钮**完全对等的深蓝方钮**——两个圆/方钮并排，视觉权重相当，
但「回首页」的实际优先级远低于「返回上一页」。

**为什么返回钮固定显示**：早期实现按「有无站内历史」条件渲染，导致同一页面在直接从地址栏
进入（无历史）时按钮消失、从站内点进来时又出现，页头高度与元素位置随来源跳变。
现改为**永远渲染**：有站内历史走 `navigate(-1)`，没有则回落首页 `navigate('/')`。

> ⚠️ **判断「能否后退」不能读 `useLocation().state.idx`**。React Router 把 `{ usr, key, idx }`
> 存在 `window.history.state` 上，而 `useLocation().state` 只暴露 `usr`（调用方传的 state），
> 所以 `location.state?.idx` **永远是 undefined**，任何 `idx > 0` 判断都会恒假。
> 必须直接读 `window.history.state.idx`（并处理取不到时的 0 值）。

**接口**：

```ts
PageBanner({
  title: string            // 必填，渲染为 <h1 class="truncate">
  actions?: ReactNode      // 靠右操作槽，窄屏随 flex-wrap 换行
  back?: boolean           // 默认 true
  className?: string
})
```

标题长时 `truncate` 收尾，不挤压 `actions`（`min-w-0` 链路已打通）。

### 12.8 全部 10 个页面必现页首标题条

**规则**：`PageBanner` 是**页面级**元素，不是可选装饰。每个页面在**所有 return 分支**上都必须渲染它——包括数据源未就绪、加载失败、无内容这几条早返回路径。判据来自这几次返工：只要有一条分支漏了，用户就会在页间跳转时看到页头忽隐忽现（m00762）。

**覆盖清单**（`src/features/**/*Page.tsx`）：

| 页面 | 位置 | 早返回处理方式 |
|---|---|---|
| `/` 首页 | `HomePage.tsx` | 无早返回；hero 面板标题降为 `<h2>`，全页仅一个 `<h1>` |
| `/library` 档案库（卡片墙） | `CollectionsPage.tsx` | `NeedSource` 传 `title={pageTitle('/library')}` |
| `/reader` 阅读器 | `ReaderPage.tsx` | 三条早返回全部包 `<div class="space-y-4">` + `PageBanner`；标题固定「阅读器」，篇目名在「剧情信息」卡片内 |
| 心链 | `HeartlinkPage.tsx` | 空会话分支带 banner；电源键挪进 `actions` 槽 |
| `/mainline` 主线 | `MainlinePage.tsx` | 本就始终渲染（`chapters.length === 0` 分支在 banner 之后），未改 |
| `/graph` 线路图 | `GraphPage.tsx` | 同上，未改；顶部图例说明行已删除（见 §12.9） |
| `/search` 搜索 | `SearchPage.tsx` | `NeedSource` 传 `title={pageTitle('/search')}` |
| `/mapping` 映射 | `MappingPage.tsx` | 单页三 Tab（AvgCharacter / 章节 / 魔术字）；「魔术字」Tab 是引擎魔术字 / 占位符 / 富文本标签对照表（数据见 `src/features/mapping/markup-data.ts`）；`NeedSource` 传 `title={pageTitle('/mapping')}` |
| `/style` 风格 | `StylePage.tsx` | 本就始终渲染，未改 |
| `/settings` 设置 | `SettingsPage.tsx` | 无早返回；分区导航 + 单面板布局（见 §12.12） |

**全项目只有「心链」一个叫法**：界面、导航、页头、首页功能卡、`index.html` 与 PWA manifest 的元描述统一写「心链」，不出现英文 Heartlink。`HeartlinkPage` / `useHeartlinkCatalog` / `/heartlink` 这些是代码标识符与路由，不是给读者看的文案，保持不变。同一页的三条 return 分支必须用同一份文案，否则早返回时会看到标题变样。

**`NeedSource` 的 `title` 参数**（`src/features/library/LibraryPage.tsx`）：

```ts
NeedSource({ error, status, title }: { error: string | null; status: string; title?: string })
```

传了 `title` 就在外层包 `space-y-4` 并渲染 `<PageBanner title={title} />`；不传则保持原来的单节点 `GamePanel`。**这个可选性是有意的**：`MainlinePage` / `GraphPage` 自己已经在页面级渲染了 banner，若它们的 `NeedSource` 再画一条就会出现双标题——所以那两处保持不传。

**`PageBanner` 与页面内容的间距由页面自己给**：banner 组件本身不带下外边距，页面统一用 `space-y-4` 容器包裹，避免和页面内已有的 `space-y-*` 叠加。

### 12.9 线路图页不写图例与数据来源说明

`/graph` 顶部原先有一行灰字：「主线全章的关卡线路，按剧情内时间排布。白卡 = 剧情，青卡 + 双剑 = 战斗，灰卡 = 无剧本存档；节点悬停看关卡详情。」**已整行移除**，页面只剩 `PageBanner` + 各章线路。

**为什么删**：卡片配色、战斗双剑图标、悬停出详情这三件事都是图本身的语言，读者看一眼节点就懂，写出来是把视觉信息再翻译成句子。而且「按剧情内时间排布」这类描述在数据变化后容易和实际不符——它描述的是实现方式，不是读者要的结论。

`GraphMapEntry` 随之去掉 `description` 字段（原来只有这一处渲染它，留着就是死字段）；页面分支也从 `entry === undefined ? … : <>…</>` 收成 `entry === undefined ? … : chapters.length === 0 ? … : …` 的三元链，少一层空壳 Fragment。

### 12.10 全站不写「解释性说明文案」

§12.9 的判据推广到全部 9 个页面：**凡是向读者解释这个页面是什么、数据怎么来的、软件怎么实现的句子，一律不写**。界面只留标题、控件与状态。

判据（三类，只有第一类删）：

| 类别 | 例子 | 处置 |
| --- | --- | --- |
| 解释性说明 | 「本软件不内置任何游戏数据」「以下组件按 2026-10-09 截图取样」「输入关键词检索全部 596 篇剧情的台词与选项」 | **删** |
| 功能状态提示 | 「加载中…」「数据源加载失败」「没有命中的台词，换个说法试试」「— 完 —」 | 保留 |
| 控件标签 / 字段名 | 「主角性别」「内置数据源」「全部分类」 | 保留 |

**已删除清单**（11 文件）：

- `PageBanner` 的 `description` 属性连同渲染块一起删除（`src/core/ui/primitives/page-banner.tsx`）——不再有「标题下方一行说明」这个能力，避免以后又被塞回说明句。
- 首页：banner description、hero 段落「本软件不内置任何游戏数据——…」、4 张功能卡的 `desc` 副标题（`FEATURES` 数组只剩 `to`/`title`/`phase`）。
- 档案库：banner description；`NeedSource` 的三段说明缩成「数据包未包含目录树。」「尚未配置数据源。」，并删掉「连接成功前此提示会一直保留。若是本地演示源，请先运行 `npm run serve:data`」。
- 检索：空查询时的整块说明面板。
- 风格页：顶部「以下组件按 2026-10-09 游戏截图取样实现…」段落。
- 设置：banner description、「仅预置地址，数据本身仍完全外置」、「粗体族用游戏同款 MiSans，按需从 CDN 加载」、字体面板底部整段镜像源说明、`==SEXn== 代词取词…`、`<size=N>` 与 `==RT== / <br>` 两条附注、「主角名（替换 ==PLAYER_NAME== 占位符）」只留「主角名」。
- 心链：「当前数据包中没有 entry=phone 的短信篇目（需要包含 pm 剧本与 contacts.json）」→「当前数据包中没有短信篇目。」
- 阅读器：错误面板底部「若为『数据校验失败』，请检查数据包该篇 JSON 是否符合 docs/data-model.md 契约」。
- 主线 / 线路图：`catalog/mainline-topo.json`、`--data/--lang` 这些构建命令从空态文案里删掉，只留「数据包不含线路图数据。」「该线路图暂无数据。」
- `BuiltinSource` 的 `note` 字段删除（`src/core/data/sources/builtin.ts`）——它只用于显示「npm run serve:data 提供的 story-data（596 篇剧本）」，唯一消费者消失后成死字段。

**唯一保留的异常**：`src/core/data/sources/package-source.ts:165` 的 `catalog/mainline-topo.json` 是真实请求路径（`fetchJsonCached`），不是文案。

### 12.11 页首标题必须等于顶栏 tab 标签

**规则**：`PageBanner` 的 `title` 就是这个页面在顶栏那个 tab 的文字，**一个页面只有一个名字**。不允许各页面自拟（此前出现过的「设置 · 数据源」「全文检索」「剧情阅读器」「主线剧情」「风格预览」「主线线路图」全部废弃）。

**实现：不手抄字符串，从导航表派生**（`src/app/nav-items.ts`）：

```ts
export const NAV_ITEMS = [ … ] as const satisfies readonly NavItemDef[]
export type NavRoute = (typeof NAV_ITEMS)[number]['to']
export function pageTitle(to: NavRoute): string
```

页面写 `<PageBanner title={pageTitle('/settings')} />`。这样有三个好处：

1. **单一真源**——改顶栏标签，页首自动跟着改，不会脱钩；
2. **编译期校验**——参数是 `NavRoute` 联合，写错路由（如 `'/setting'`）直接报 TS 错误；
3. **10 页天然一致**——不需要靠人记住"今天 tab 到底叫搜索还是检索"。

`NAV_ITEMS` 加了 `as const` 后有个陷阱：`as const` 让**缺省键**的成员（如 `keepOnTablet` 未写的 `mainline`）变成没有该属性的字面量类型，直接 `NAV_ITEMS.filter(i => i.keepOnTablet === true)` 会报「属性不存在」。解法是先收宽：`const ALL_ITEMS: readonly NavItemDef[] = NAV_ITEMS`，再用 `ALL_ITEMS` 切 `LG_SLOT` / `MD_SLOT`。

**阅读器页的例外处理**：标题固定「阅读器」（不能显示篇目名，否则同一页的标题会随所读篇目变），篇目名移到「剧情信息」卡片内的 `<Kv k="篇目名" …/>` 单独一行。

**风格页的组件样例**：`StylePage` 里另有一处 `<PageBanner title="示例标题" />`，那是**组件样例展示**（演示 banner 长什么样），不是页面 banner，不能改成 `pageTitle(…)`。它原先写的是「主线剧情」，为避免和真标题混淆、以及免得 SSR 检查把这条样例当成第二个 h1 误判，改成了中性的「示例标题」。

**首页功能卡也走同一真源**：`FEATURES` 原来各写一份标题（`剧情档案库` / `剧情阅读器` / `全文检索`），与顶栏「档案库 / 阅读器 / 搜索」不一致。现在数组只留 `to` 与 `phase`，卡片标题渲染 `pageTitle(f.to)`；`to` 的类型是 `NavRoute`，写了不存在的路由会编译失败。

保留在其它位置、**不算违规**的两处：

- `src/features/library/LibraryPage.tsx` 的 `KIND_LABEL` 标签表里有 `mainline: '主线剧情'`——那是**档案分类名**（主线/心链/活动剧情…），不是页面标题；
- `index.html` 与 PWA manifest 的 `description` 里「星塔旅人粉丝剧情阅读器与心链短信模拟器」是**软件自述**，把软件称作"剧情阅读器"，与页面标题无关。

**验证方式（可复用）**：用 esbuild 把 10 个页面 SSR 成静态 HTML（`--bundle --platform=node --format=cjs --alias:@=./src`，必须带 alias，esbuild 不认 tsconfig 的 `@/*`），断言每页**第一个 `<h1>` 的文本 === `pageTitle(route)`**。取「第一个」而不是「唯一一个」，是因为风格页的组件样例本身也会渲染成 `<h1>`。

### 12.12 设置页：分区导航 + 单面板

**旧方案（双列分组卡片）已被推翻**，理由记在下面「为什么换」。现行结构：

```
PageBanner（title = pageTitle('/settings')，无 actions）
└─ flex flex-col gap-4 lg:flex-row lg:items-start
   ├─ 分区导航（SideTabs）
   └─ 单分区面板（唯一可见）
```

页首**不带当前数据包名**：包名与版本已经在「数据源 → 当前连接」里以全幅卡片呈现，页首再写一遍是同一信息的第三个出口，且 `text-10px text-white/55` 落在深蓝页顶，读不清也占位置。

#### 分区

五个分区，一次只显示一个。顺序固定：

| id | 名称 | 内容 |
| --- | --- | --- |
| `source` | 数据源 | 当前连接、数据源表格（内置 + 远程同表）、本地数据包 |
| `reading` | 阅读偏好 | 主角名 / 主角性别、台词渲染开关 |
| `font` | 字体 | MiSans 镜像源、加载状态、CSS 地址 |
| `storage` | 存储 | 缓存占用统计（IndexedDB + 运行时 Cache Storage）、三档清理 |
| `about` | 数据包 | 包身份、内容规模、能力、诊断 |

**导航就是风格页那套分类**：直接复用 `SideTabs`（游戏侧栏同款），不另写一套。选中=深蓝斜切旗标（`rounded-r-pill` + `[transform:skewX(-8deg)]`，内容反向摆正），未选=白胶囊 + `text-ss-primary-ink`，两者都带 `shadow-game`。**不带图标**——风格页的分类只有文字，设置页加图标就变成另一种导航。

**形态随断点变**（`lg` = 1024px）：

- `≥ lg`：左侧竖排定宽 `w-44`、`gap-2.5`，左内边距 `pl-5` 比右侧 `pr-3` 多 8px（斜切吃掉左缘一角，等距反而显得贴边）。
- `< lg`：变为顶部横排可横滑，`-mx-4` 出血 + `px-4` 补回内边距（让胶囊能滑到贴边），`snap-x` 吸附 + `overflow-x-auto`，内边距改回对称 `px-4`；斜切保留，选中态仍是同一套旗标。

选中态在两种断点下都带 `aria-current="true"`，键盘可达（`focus-visible:outline-ss-cyan`）。

**为什么换**：旧的双列卡片把「当前连接 / 内置源 / 远程 URL 表单 / 已保存列表 / 本地文件夹 / 断开」六件事全塞进一张卡，读者要在一列里从上找到下才知道自己在哪一步；窄屏两列堆叠后「数据源」和「阅读偏好」的边界直接消失。分区导航把每个时刻可见的面积压到一屏以内，且窄屏只需横滑一条胶囊就能切区，语义不丢。

#### 数据源 = 一张可编辑表格

「数据源」分区的核心是一张表，**内置源与远程源同一张表**——内置源只是「地址可改、不可删」的行。三种接入方式（内置 / 远程 / 本地文件夹）不再各占一块，本地文件夹单独留在「本地数据包」节（它不是 URL，进不了表）。

表头固定三列 + 操作列：`名称` / `地址`（`wide`）/ `状态`，轨道 `minmax(7rem,0.7fr) minmax(0,2.4fr) 4.5rem 7.5rem`（末段留给操作）。

- **桌面端**（≥ `md`）：CSS Grid 一行四项，走 `--dt-track` 变量。
- **窄屏**：退化成两列卡片式（`grid-cols-[minmax(0,1fr)_auto]`），`wide` 列 `col-span-2` 占满整行。**不横向滚动**——地址是最长的字段，横滑会把它一直切掉。

行状态与动作（顺序固定，读屏与视觉都稳定）：

| 位置 | 内容 |
| --- | --- |
| 状态列 | 当前行 `SetTag tone="on">使用中`；非当前行 `—`（同高度占位，避免行高跳动） |
| 操作 · 当前行 | `—` 占位，不给按钮 |
| 操作 · 非当前行 | `连接`（`SetButton`）→ `Pencil` 编辑 → 内置行「已修改」时 `RotateCcw` 还原出厂 → 远程行 `Trash2` 删除 |

**行内编辑**：点铅笔进入该行编辑态，整行只读格换成 `EditField`，操作格换成「保存 / 取消」。回车保存、`Esc` 取消。编辑键：远程源用 `url`，内置源用 `builtinId`，新增行用字面量 `'new'`。

- 地址为空时不弹全局错误，只把输入框标红（`aria-invalid` + `border-ss-danger`）+ 框下字段提示「地址不能为空」；保存按钮仍可点，点了才标红。
- **内置源保存后与出厂值完全一致时删除覆盖**（`setBuiltinOverride(id, undefined)`），不留「看起来一样但存了一份」的脏数据。已偏离出厂值的行在名称旁挂 `已修改` 标签，可用 `RotateCcw` 一键还原。
- 远程源改地址依次走 `updateRemoteUrl` → `renameRemote`；若新地址与已有条目重复，store 会合并掉旧键，页面用 warning `SetNotice` 说明「已合并为一条」。
- **保存只改 store，不自动重连**。地址变了需要用户再点「连接」——静默重连会在用户还没确认新地址可用时先把当前连接弄断。

#### 面板内容约定

每个面板由若干个 `SetSection` 竖排组成，节与节间距 `gap-3`（内层 `space-y-3`）。**不允许再出现第二层并排卡片**——同一个面板内一律纵向堆叠，理由同上：并排会在窄屏退化成无边界的两坨。

`SetSection` 的结构：顶部一条青色渐变分节条（`from-ss-cyan-soft to-ss-tint`，左侧图标 + 标题，右侧 `aside` 放状态标签），下方白色内容区。`flush` 为真时内容区不带内边距，供表格型列表使用。

#### 行内原语（`src/features/settings/ui.tsx`）

全部 `Set` 前缀，**只为设置页服务，不放进 `src/components/ui`**：

| 组件 | 签名要点 |
| --- | --- |
| `SetSection` | `{icon, title, aside?, children, flush?, className?}` |
| `SetGroupTitle` | `{children, hint?}` |
| `SetRow` | `{label, hint?, htmlFor?, children, stacked?, divided?}` |
| `SetSwitch` | `{checked, onCheckedChange, label}`，`role="switch"` |
| `SetSegmented<T>` | `{value, options, onChange, ariaLabel}`，`role="radiogroup"` |
| `SetButton` | `{variant: 'solid'|'outline'|'quiet'|'danger', icon?, loading?}` |
| `SetIconButton` | `{icon, label, tone?}` |
| `SetStatusPill` | `{status: 'idle'|'loading'|'ready'|'error'}` |
| `SetTag` | `{tone: 'default'|'on'|'off'}` |
| `SetInput` | 白底 `h-9`，原生 input |
| `SetSelect` | 原生 `<select>` + 自绘 `ChevronDown`，保留键盘与滚动选择 |
| `SetNotice` | `{tone: 'info'|'success'|'warning'|'error', onDismiss?}` |
| `SetConfirm` | `{question, confirmLabel, icon?, tone?, onConfirm, onCancel}` |
| `SetMeter` | `{segments: {value, tone: 'kv'|'stories'|'search'}[]}`，按构成比例画 |

表格专用原语在 `src/features/settings/data-table.tsx`，与 `ui.tsx` 分开（一个是容器一个是单元格）：

| 组件 | 签名要点 |
| --- | --- |
| `DataTable` | `{columns, trackTemplate, label, children}`，`role="table"`；表头 `hidden md:grid` |
| `DataRow` | `{columns, cells, editor?, editing?, actions, onSave?, onCancel?, current?, saveDisabled?, invalid?, formId?}` |
| `CurrentBadge` | `{current}`，见上表「状态列」 |
| `EditField` | `{label, value, onChange, placeholder?, mono?, autoFocus?, onSubmit?, onCancel?, invalid?, invalidHint?}`，回车提交 / `Esc` 取消 |
| `RowActions` | `{children, editing?}`，行尾动作容器 |

`DataRow` 的单元格数量取 `max(cells.length, editor.length)`：新增行没有只读内容（`cells` 为空），但编辑态输入框必须照常铺满各列；用 `cells.length` 驱动会让新增行整行空白。

**新增自定义类必须登记 `src/lib/cn.ts`**（`extendTailwindMerge`）：目前登记了 `rounded:[pill,game,card,bubble,phone]`、`font-size:[10px,bubble]`、`shadow:[game,pop,bubble]`、`border-w:[phone-pad]`。未登记的 `rounded-*` / `text-*` / `shadow-*` 在 `cn()` 合并时不会被识别为同类，覆盖会静默失效。

#### 交互规则

1. **破坏性操作一律行内二次确认**（`SetConfirm`），不用 `window.confirm`：断开数据源、删除数据源、三档清理。确认钮自动聚焦，`Esc` 取消。
2. **操作必须有结果反馈**：每个异步动作经 `runTask(label, fn)` 包装，成功 `show('success', label + '成功')`，失败 `show('error', label + '失败：' + msg)`。`useTransientNotice` 只让 success / info 在 3.2s 后自动消失，**error 常驻**直到用户关掉或下一次操作——失败信息一闪而过等于没提示。
3. **动作互斥**：`useSingleFlight` 用 `busyRef` 同步闸门 + `busy` 状态做按钮 loading，防止连点重复发起。闸门挡下时返回 `BLOCKED` 哨兵，调用方据此区分「成功」与「没轮到」，不要把哨兵当成失败弹提示。
4. **表单回车即提交**：行内编辑与技术输入用 `EditField` / `SetInput` 的 `onKeyDown` 捕 `Enter`，`Esc` 取消。
5. **按钮文案用「动词 + 对象」**：`清理缓存` / `清空缓存` / `清空进度`，而不是三个都叫「清理」——低视力或读屏时，三个「清理」无法区分。
6. **本地文件夹入口不唯一**：支持 File System Access 时给「选择文件夹」（`showDirectoryPicker`），不支持（Safari/Firefox）时退化为 `webkitdirectory` 的「选择文件夹（兼容模式）」。后者只能一次性读全部文件进内存，故文案必须区分。目录句柄会存进 IndexedDB，刷新后自动恢复；权限失效时用「恢复上次目录」重试，失败给出可读原因。

#### 状态展示口径

- **数据源**：未连接显示 `SetStatusPill idle` + 「尚未连接数据包。」；就绪显示包名、数据源名、`v{version}` / `schema {schemaVersion}` / `远程|本地` 三个 `SetTag`；错误时直接把 store 的 `error` 原文放进 `SetNotice tone="error"`，不二次包装。
- **缓存统计**：`cacheStats()` 统计 `kv / stories / search / total / approxBytes / bytes{kv,stories,search}`；**占用条按构成比例画，不按容量满格画**——数据包常态几十 KB 到几 MB，按 256 MiB 满格算永远是一条看不出信息的线，构成条至少能读出「谁占得多」；总量另用数字给出。四个分项各带自己的字节数，条数说明不了谁占空间。首次进入是 `0 B` 属正常：目录与索引在首次打开篇目时才落缓存。
- **字体**：用 `document.fonts.check('700 16px MiSans')` 轮询判定（最多 16 次 × 500ms），三态标签 `已加载` / `系统字体` / `检测中`；判定失败给 `SetNotice tone="warning"`，并回显实际请求的 CSS 地址。
- **数据包**：`capabilities` 逐项列出，缺项同时写出「缺了会怎样」（这是**功能状态**，不是解释性说明，按 §12.10 保留）。

#### 与 §12.10 的关系

设置页属于 §12.10 清理最重的一页。重构后**仍然禁止**的：banner 描述、「仅预置地址，数据本身仍完全外置」、「粗体族用游戏同款 MiSans，按需从 CDN 加载」、镜像源底部整段说明、`==SEXn==` / `<size=N>` / `==RT==` 等占位符附注、「主角名（替换 ==PLAYER_NAME== 占位符）」的括号部分。

本轮新增的边界判断：`SetRow` 的 `hint` 只允许写**字段用途**（如「留空则显示默认名」），不允许写**为什么这样设计**。能力缺失时写「缺了会怎样」算功能状态，允许。

#### 验证方式

设置页没有路由级 SSR 断言可借（§12.11 那套只验标题），分三层验：

1. **SSR 文本结构**：把五个面板分别 SSR 成静态 HTML 检查空态文本。

   ```bash
   npx esbuild verify-tmp/entry.tsx --bundle --platform=node --format=cjs --alias:@=./src --outfile=verify-tmp/out.cjs
   ```

   **踩坑一**：esbuild 不读 tsconfig 的 `@/*`，必须显式 `--alias:@=./src`。
   **踩坑二**：`renderToStaticMarkup` 下**所有 zustand 选择器都拿到初始 state**——`node_modules/zustand/esm/react.mjs` 的 `useSyncExternalStore` 第三参（getServerSnapshot）是 `() => selector(api.getInitialState())`。所以 SSR **永远验不出 ready / error 分支**，切换 store 状态再渲染也只能看到初始态。这部分必须交给第 3 层。

2. **store 行为单测**（`node` 直跑，不进仓库）：用 esbuild 打包成 esm 后跑断言，覆盖 `selectEntries` 入表/排序/判等、`addRemote` 归一化与去重、`updateRemoteUrl` 合并与断开、`setBuiltinOverride` 覆盖与还原、`removeRemote` 删当前行会断开、前缀往返等纯逻辑。

3. **真实浏览器交互**：启动 `npm run dev`（5173）后，用 Chrome DevTools Protocol 驱动——`--remote-debugging-port` 起一个 headless Chrome，`node` 侧用 `Runtime.evaluate` 点按钮、读 `role="table"` 的行文本、`Page.captureScreenshot` 存图。**SSR 验不到的分支只有这一层能碰**（连接成功、错误提示常驻、新增/编辑/删除行、窄屏布局退化）。

截图宽度至少两档：`1280` 验桌面（左侧竖排旗标 + 表格一行四项）、`420` 验窄屏（横排胶囊 + 卡片式行）。

### 12.13 阅读器的一话出口（播完 / 读完之后）

**规则**：读完一话，页面末尾必须给「返回」与「下一话」两个出口；不给读者留「这章看完了，然后呢」的空档。

形态（两处一致，只是容器不同）：

| 出口 | 视觉 | 文案 |
|---|---|---|
| 返回 | 白底胶囊 + `text-ss-primary-ink shadow-game`，`text-xs font-semibold` | 主线：从 `/mainline` 来「返回本章线路图」，从 `/graph` 来「返回线路图（整图）」；多集故事：「返回档案库」（落回 `/library?kind=<分类>`） |
| 下一话 | 主色胶囊 `bg-ss-primary text-white`，同档字号字重 | 主线：同章「下一话 · 02A 深夜潜入 ›」、跨章「下一章 · 第八章 ›」；多集故事：「下一话 · 寻猫记 · 其二 ›」（悬停提示给出「所属卡片 · 第 N/M 话」） |

- 播放模式：紧接在「— 完 —」条下方，`flex justify-center gap-2`；
- 全文模式：正文 beat 列表之后，同样的按钮组；
- **两处出口都成立才渲染按钮组**（有「下一话」没「返回」也要给按钮）。

**主线篇目的接续**：主线篇目读完一话，页面末尾必须给「返回线路图」与「下一话」两个出口。

**多集故事（诺瓦异闻 / 心链 / 旅人剧情 / 员工手册 / 活动期 …）也有出口**：

- 「下一话」= **档案库那张卡片里的下一篇**——卡片顺序是这些故事唯一的顺序来源（它们没有线路图）；
- 「返回」= 回档案库的对应分类卡片墙；
- 一篇一卡的分类（秘纹故事 / 「其它」里的散篇）**没有出口**——没有「下一话」可接；
- 读完一集的最后一句时只有「返回档案库」，没有「下一话」（与主线读到章末同构）。

**为什么「下一话」按拓扑推而不按编号 +1**（仅主线）：编号在章内不连续且有分叉（`01 → 02A/02B/02C → BT01 → 03B …`），08A/08B 是同列对称支线，BT 关按游戏插位，追忆链挂在中段。按编号猜会跳过战斗关、走进不存在的 02D。拓扑推导的规则写在 [`progress.md`](./progress.md) §2「阅读器」与 `src/features/topo/next-story.ts` 文件头。

**终局 BE 接在所属卡后面**：场景的终局（BE）卡是阅读序的一环——所属卡读完接它的终局（「下一话 · 终局 妈妈」），终局播完才接该卡的后继或下一章。

**支线不自动接**：主链只走车道最近的一条出边；08B / 02B / 02C 这类同列分叉支线要读者自己在线路图上点。这是有意的——游戏内也是玩家选线，自动串成一条会把分支剧情演成唯一剧情。

**连播不堆历史**：`replace` 导航 + `fresh=1`（跳过该篇进度恢复，从头播）；`PlayMode` 以 storyId 作 `key` 重新挂载，否则同一路由换 `?story=` 会继续用上一篇的会话状态。

**规则只有一份**：多集故事的接续表不另写一套分组，而是消费档案库分组的产物（`features/collections/story-groups.ts` → `features/reader/next-episode.ts` 的 `buildEpisodeSlots`）——卡片怎么分、组内怎么排，改的仍是那一个文件。

### 12.14 档案库页：一卡一组的策展视图

`/library`（`src/features/collections/`）把数据包目录树摊成**卡片墙**：一张卡 = 一组有内在关联的篇目，而不是一篇一张卡。

**与主线页的分工**：本页把数据包目录树摊成**卡片墙**（策展视图），主线页只收 `stm*` 主线篇目。两者读同一份 `catalog/collections.json`，区别只在呈现。

**分组规则全部在 `story-groups.ts`（纯函数，无 React、无 IO）+ 分类元数据在 `collection-meta.ts`**，界面只负责画：

| 分类（`CollectionKey`） | 卡片单位 | 档名来源 | 组内行名 |
|---|---|---|---|
| 主线剧情 `mainline` | 一章 | `StoryChapter` 文本表章名 + 副题 | 完整篇名（同章篇名无公共前缀） |
| 诺瓦异闻 `nova` | 一篇异闻（3–4 话） | `StorySetChapter` 文本表：`#01` + 异闻名 | 完整篇名（`… 其一/其二`） |
| 心链 `heartlink` | 一位旅人 | 联系人名 ＞ 说话人名 ＞ 编号，副标为联系人签名 | 剥掉所有者前缀后的「第01话」 |
| 旅人剧情 `cg` | 一个 CG 故事集 | 组内最长公共标题前缀（≥2 字），否则所有者名 | 「篇名 · 其一/其二/其三」 |
| 员工手册 `cg-npc` | 一位 NPC | 说话人名 ＞ `CG <编号>` 兜底 | 完整篇名 |
| 秘纹故事 `cg-standee` | 一张秘纹 | 秘纹名 | 简介首句（与秘纹名同文时回落秘纹名） |
| 活动剧情 `event` | 一期 | 组内首篇标题 + `第 N 期` | 完整篇名 |
| 战斗气泡 `battle-bubble` | 一章 | `bbm<章号>_<序号>` 的章号 → `序章`（0）`第一章`…`第九章`；`bbm10001` → `特别篇`；`bbm_dorm*` → `魔王之塔` | 照抄原文 id（`BBm06_BT01`） |
| 其它 `other` | 一篇（委托除外） | 数据包原始标题 | 同篇名 |
| 其它 · 委托 | 全部 `dp_*` 合一张卡 | 固定「委托」（副标「单人 · 多人」） | 原始 id（`dp_single114` 尾号是角色编号，不拼「第 N 话」） |

**海报版式**：主线 = 左侧竖版海报（`chapter_stage_XX`，素材自带外框，按画面区裁），旅人剧情 = 左侧竖版
**人物立绘**（`head_<编号><篇>_XL`，290×372 半身像；**按侧栏宽度铺满、保持原比例不裁**，
主线那套「按画面区裁」是章节竖图专用，立绘没框，套上去只会把人物切掉两边；比侧栏矮，纵向居中），
员工手册 = 左侧竖版**TJ 全身立绘取上半**（`head_npc<编号><篇>_TJ`，322×787 竖长条；按栏宽铺满会高出一倍，
顶对齐只露上面一半＝头 + 躯干，再放大 1.3 倍抹掉四周留白），诺瓦异闻 = 顶部横幅（`banner_StorySet_<编号>`，带硬边框，
按卡面裁法裁掉外框），秘纹故事 = 顶部横幅（`outfit_<编号>_d`，满幅插画，铺满不裁）。
侧海报素材未必人人都有，图 404 时**整张卡退回无图版式**，不留半张空白的固定高度卡壳。

**组内行名的两条细则**（都是数据实测出来的，别"优化"掉）：

- **心链 / CG 的前缀剥除要同时试名字和编号**。`contacts.json` 只有 28 位联系人、`speakers.json` 有 586 位，没有联系人名的旅人，标题前缀写的是**原始编号**（`116 · 第01话`）。只按名字剥会把这串内部 id 直接印到界面上。
- **上下中篇换成序号，篇名保留**。CG 组内只留「上/中/下」等于让用户看三个光秃秃的字；`story-groups.ts` 的 `partName` 保留完整篇名，只把后缀改成 `其一/其二/其三`（`寻猫记 · 其二`）。
- **同卡同名的篇目要区分**。数据里真有同名不同篇（主线 `stm00_01`/`stm00_02` 都叫「最初的起点」，简介完全不同），`disambiguate` 给**后出现的**那一行补摘要首句限定，第一行的原文不动；没有摘要就补篇目序号，绝不编名字。

**其它 `other`（兜底分类）**：目录树和 `idPrefix` 都认不出来的篇目落这里，一篇一卡、原样显示标题。当前有 1 篇固定在「其它」：`gd_gacha`（抽卡演示，19 句，无标题、无所有者）——目录树把它塞进活动目录的 `all/全部` 组，但它既不是活动期次也不属于任何分类的依据，因此 `story-groups.ts` 用 `OTHER_IDS` 显式排除到「其它」，不污染活动剧情的组数与顺序。除此之外，数据包升级带来新前缀时也会冒出来；它不硬塞进主线/活动。`claimsStory` 对**没有 `idPrefix` 的分类返回 false**——若按"未声明即全认"，`other` 会把每一篇都抢走。


**分类 ≠ 目录树**：数据包的目录粒度比分类粗，所以归属由 `collection-meta.ts` 的 `idPrefix` 决定，而不是靠 `Collection.kind` 一对一映射：

- 诺瓦异闻（`stsp*`）在目录树里被并进**主线**最后一组 `sp`——但它是独立的故事集体系（`StorySetChapter`/`StorySetSection` 表 vs 主线章节表），所以单开一页，主线页只收 `stm*`。
- `cg` 目录里混着**三类**：`cg_<旅人>_<序号>` 是**有剧情的 CG 故事**（`cg`），`cg_npc<编号>_<序号>` 是 **NPC 向的 CG 短篇**（`cg-npc`，如 `cg_npc133_01 孤独的店员`），`cg_disc<N>` 是没有剧情分支的**立绘 CG**（`cg-standee`）——三者性质不同，共用一个目录 kind、靠各自 `idPrefix` 认领。
- `commission` 目录（`dp_single*` / `dp_multi*`）**不单开分类**：19 篇短委托合并成一张「委托」卡，放在「其它」里；`st_sys*`（回归引导 / 士兵介绍）同样被目录树归进活动目录，但它不是活动期次，也强制归「其它」。
- 多个分类可共享同一目录 kind，`buildAllGroups` 对每篇篇目按「声明了该 kind 且带 `idPrefix` 的分类」逐个判定，命中即归入，都不中才按 `directoryKey` 兜底；目录树完全没提到的篇目再按 `PREFIX_KEYS` 兜底，**仍认不出来的落 `other`**。四档兜底保证 596 篇一篇不丢（`scripts/verify-groups.ts` 校验重复与遗漏）。例外先于目录树：`OTHER_IDS`（当前只有 `gd_gacha`）里的 id 无论目录树怎么标都强制归 `other`。
- **`idPrefix` 支持正则**：`cg` 用 `/^cg_(?!npc|disc)\d+_/` 排除 `cg_npc*` / `cg_disc*`，否则裸前缀 `cg_` 会把另外两类也抢过来（实测 bug：拆完后旅人剧情仍是 152 篇、员工手册/秘纹故事为 0）。

**为什么按这些字段分组而不读正文**：id、标题、目录树、`commandCount` 就够，所以卡片列表一次渲染完，不必等 596 篇正文 IO。实测分布（主线 191/12 组、活动 114/12 组、诺瓦异闻 59/19 组、心链 74/42 组、旅人剧情 126/42 组、员工手册 8/4 组、秘纹故事 26/26 组、战斗气泡 37/12 组、其它 22/4 组）写在该文件头注释里，改规则时对照着看。

**视觉四条**：

1. **卡片头是合集专属的，不复用章节标题族**。主线选章那一族——`StoryCard` 的章名条（深蓝渐变右端淡出 + `✦` 青色前缀，位于海报卡内）与 `SectionBar` 的分节条（左端 `clip-path` 斜切、右端真圆的青色渐变胶囊）——语义是「一章主线 / 一个游戏分节」，套到「一个篇目集合」上会被读成主线章节。

   合集卡头改用：**中性浅蓝灰底**（`--color-ss-set-head` `#e9f0fa`，下边 `--color-ss-set-head-edge` `#cfe0f4`）+ **左侧 3px 家族色竖条**（`collection-meta.ts` 的 `colorInk`，内联 `style`）+ 主色深蓝标题 `text-ss-primary-deep` + 白底描边的 `N 篇` 胶囊。识别靠**家族色**而不是斜切造型，一眼就能和章节卡区分开；标题、卡壳、行样式仍走全站令牌（`bg-ss-card` / `border-ss-card-border` / `rounded-game` / `shadow-game` / `ss-row-line` / `ss-tint`）。

   卡片**结构语义**走 `components/ui/card.tsx` 的 shadcn 原语组合（2026-10 升级到 new-york v4 结构：全员 `data-slot` 标记；`CardHeader` 是两列 grid，无 `CardAction` 时退化为单列；`CardTitle` 是 h3、`CardDescription` 是 p，自带大纲语义）——`StorySetCard` = `Card`（卡壳）+ `CardHeader`（卡头）+ `CardTitle`（章名）+ `CardDescription`（副题）+ `CardAction`（`N 篇` 胶囊）。该组件的皮肤仍是游戏令牌（同先例 D25：配色仍游戏配色，排版基本不变），v4 的 `flex flex-col gap-6 py-6` 间距模式**不取**——本项目卡壳段落自带描边/色带，间距由内容自定。内容列用 `minmax(0,1fr)` 而非 v4 的 `1fr`，否则长标题的 `truncate` 会被 grid 的 min-width:auto 顶破。行列表用 `divide-y divide-ss-row-line` 做行分隔（见第 4 条）。
   - 同样避开 `SectionBar` 的还有**统计条**：改成深蓝实心胶囊 + 家族色小圆点，不画分节条。**不挂英文代号**（`MAIN STORY` / `CG ART` 之类）——中文分类名切换条上已经写清，中文介面里全大写英文只是装饰噪音；`CollectionMeta.en` 字段因此整体删除，不留死数据。
   - **浅底是硬要求**：家族色里粉 `#f26d9d`、青 `#27cfe2` 铺白字只有 **1.8–2.6:1**，所以家族色只出现在竖条、圆点这些不承载文字的位置，标题一律主色深蓝。

   > 两次踩坑都记在这里：v1 给每个分类配一个**铺满卡头的色相**，整页像调色板且对比不达标；v2 改用主线那族的深蓝斜切条，虽然"有既有语言"，但把合集读成了主线。结论是**复用令牌可以，复用带语义的造型不行**。
2. **卡片全摊开，不做折叠**。卡片头是纯展示的静态块（标题 + 副标 + `N 篇` 徽章）：合集页的价值是一眼扫完全部篇目，折叠会把内容藏起来，也让徽章失去对照意义。
3. **瀑布流分列，但要「行优先」**。一张 2 篇的卡和一张 29 篇的卡若用等高 grid 同行会被拉成同高，下面空出一大片（主线第一章 vs 特别篇就是这种情况），所以要分列；但分列方式必须是**按阅读顺序逐张塞进当前最短的列**，不能是 CSS `columns`。
   - 踩坑：CSS multi-column 是**列优先**——它把内容平均切给每一列，于是浏览器里读到的顺序是「第 0 列从上到下（00→03→06→09）、再第 1 列（01→04→07）」。卡片本身是有编号的章（第一章…第九章），列优先下用户一眼看到的是 00/03/06 而不是 00/01/02。实测三列断点的 DOM 顺序就是 `0,3,6,9 / 1,4,7 / 2,5,8`。
   - 现在的做法（`CollectionCards.tsx` 的 `MasonryGrid`）：`useLayoutEffect` 里量出每张卡 `offsetHeight` 并用 `ResizeObserver` 跟踪（展开/字体重排都会变），按 DOM 顺序遍历，把每张卡放进**当前累计高度最小的列**（同高取更左的），再分列渲染。断点仍是 1 / 2 / 3 列（640px / 1280px），但**列容器只写 `flex items-start gap-4`、每列 `min-w-0 flex-1 flex flex-col gap-4`**，列容器上不挂任何 `sm:` / `xl:` 变体——列数只由 JS 决定，CSS 不再二次表态。
    - **禁止用绝对定位分列**（踩过的炸版事故）：曾把三列写成 `xl:absolute xl:top-0` + `left: calc(...)`，而分列容器是 `static`，于是三列全部脱离文档流 ⇒ 外层高度塌成 0（`body.scrollHeight` 只剩视口高、页面不再滚动）、绝对定位的包含块退回初始包含块 ⇒ 分列墙整体骑到页面顶部，盖住导航、分类切换条和页首标题。验收口径：任何断点下 `document.body.scrollHeight` 必须大于视口高（篇目多于一屏的分类不可能一屏装完），每张卡 `getBoundingClientRect().y` 必须落在页首标题之下。
   - 实测三列顺序 `0,3,6,9 / 1,4,7 / 2,5,8` 变成按行的 `00 01 02 / 03 04 05 …`（每列仍是"哪列最短放哪列"，所以不是机械的三角形排布，而是既保阅读顺序又少留白）。
4. **点整行进阅读器**，行右侧显示句子数（`commandCount`），静态白底 + `ss-row-line` 分隔（`divide-y divide-ss-row-line`，行 hover 才上 `ss-tint` 底色）；行首圆点用家族色。

**卡片形态：三种（2026-11-14 改版）**

一张卡 = 一组篇目，但**卡的构图**按这组有没有专属素材分三种（`CollectionCards.tsx` 的 `cardKind(set, showPoster)`）：

| 形态 | 适用 | 构图 |
| --- | --- | --- |
| `side` 侧边竖图 | **只有主线剧情** | **卡头整行置顶**；卡头下方分栏：左侧一张窄竖版海报（`chapter_stage_XX`，`w-32`），右侧篇目列表 |
| `top` 图在上 | 诺瓦异闻 / 活动剧情 / 秘纹故事（以及任何有组横幅的组） | 卡面横图铺在**最上方**，下面卡头 + 篇目列表 |
| `plain` 纯列表 | 其余全部分类（心链 / CG / 委托 / 气泡 / 其它） | 卡头 + 篇目列表，无图 |

- **卡头右侧：年份在 `N 篇` 前面**：章卡（主线）的卡头右侧先写**纪年**再写篇数——`星塔历 996 年  12 篇`。纪年是章的时间坐标，和篇数同属「这一章的元信息」，所以紧挨在篇数前面。来源是线路图章节的 `era`（`catalog/mainline-topo.json` → `MainlineChapter.era` → `MainlineChapterRef.era`）；没有线路图时退回 `StoryChapter.N.3`（同一张文本表里也有纪年，`useChapterTable` 折 `.3` → `era`）。样式是弱一档的 `text-ss-ink-faint` 文字（不占胶囊、不抢章名），**不是第二个胶囊**——两个白胶囊并排会把卡头变成徽章墙。分类里没有纪年（诺瓦异闻 / 心链 / CG …）就什么都不显示。
- **侧图只给主线**：别的分类没有章级别的竖版素材，硬凑会露出错位的图。诺瓦异闻、活动剧情与秘纹故事走「图在上」，其余分类本来就是纯文字列表。
- **「图在上」的海报跟卡片圆角走，不透出页面背景**：卡片本体保留 1px 浅色描边（`ss-card-border`）与 10px 圆角（全站卡片统一样式）；卡片的 `overflow-hidden` 会把子元素按「圆角减掉描边宽度」= 9px 的圆弧裁掉，海报是矩形，直接铺就被切掉两角，切口处露页面背景（看着像「海报右上角缺了一块、透明的」）。所以海报框自己带上**同半径的圆角**（`rounded-t-[calc(var(--radius-game)-1px)]`），裁切弧与卡片裁切弧完全重合 → 卡片不再切它，两角露出的是海报框自己的底色。海报框底色用卡片白（`bg-ss-card`）而不是深蓝：秘纹插画 `outfit_*_d` 自带透明留白与圆角，白底时像一张贴在白卡上的圆角照片，深蓝会在插画四周留一圈蓝边。
  > 素材自己的透明边也要裁：秘纹插画外沿留白 2px、四角圆角半径约 7px（逐像素实测）。`BannerImage` 的 `fit='cover'` 分支因此把图**放大 5%**（约 12px 宽 / 8px 高，含 21:9 画框本身裁掉的 3px），把透明边整体推出画框，画面四周不留白边。
- **活动期的卡面图来自数据包，不在前端写死**：活动横幅素材是 `Icon/ActivityReview/ep_event_<主题id>_banner`（388×164，与 `banner_StorySet_NN` 同规格，裁法共用 `BannerImage`），但主题 id（11100 / 20101 / 10104 …）与期次号**没有推导关系**（第 1 期 11100、第 2 期 20101、第 3 期回到 10104），推不出来。对照关系由数据管线从游戏的两张表读出后随包分发：
  - `ActivityStory`：一行一条活动剧情，行内带脚本 id（`STev_01_01`）与逐篇插图（`Icon/ActivityStory/ep_event01_01`），行 id 前 5 位就是活动主题 id；
  - `ActivityStoryChapter`：一行一期活动，带该期的四个素材（`zs_<id>_title_logo_lang` / `ep_event_<id>_icon` / `_bg` / `_banner`）。

  两张表按主题 id 连接，产出数据包里的 `catalog/activity-themes.json`（期次 → 主题 → 素材 + 篇目 → 逐篇图），前端只按期次号查表（`story-groups.ts` 的 `eventBanner`）。数据包没有这张表时活动期次就不出图，不报错。
- **卡头整行，图片只是下面的分栏**：三种形态的卡头都**横跨卡片全宽、固定在最上面**（`SetHead` 是三形态共用的），图片与篇目列表并排在卡头**下面**。不是「海报占左半、卡头挤在右半」——那种构图把卡头降级成了海报的附属说明，而卡头恰恰是这一组篇目的唯一身份（章名 + 副题 + 篇数）。
- **海报栏不等于目录栏，二者不是五五分**：海报栏固定 `w-32`（128px），列表栏吃掉剩下的宽度（卡片约 360px 宽 ⇒ 海报约占 1/3）。海报是身份标识，列表才是这张卡的主体内容。
- **主线侧图是「选章竖图」不是「章节海报」**：素材 `chapter_stage_01`…（`Icon/MapChapter/` 下的 416×615 与 390×667 两族），和主线选章页用的是同一批图。**纯图，不叠文字条**——章号白条 / `✦` 章名深蓝条 / 副题白条是 `StoryPoster` 那套文字条的专属排版，叠到竖图上会挡住人脸；卡头右侧已经有章名 + 副题了，重复一遍只是噪音。
- **侧图要遮住素材自带边框**：素材四边自带描边 / 白拱留白（416 家族：外 2px 黑 + 1px 深蓝 + 6px 白，上/左/右 9px、下 18px；390 家族：上/左 32px、右侧到 364px 的白拱，底部是软淡出），直接铺会露出整圈框。
  - 做法是**按源图坐标裁**，不是按容器百分比裁：`<img>` 保持源图比例、`height` 给百分比，`clip-path: inset()` 的百分比相对 **img 自己的盒子**（与源图等比 ⇒ 百分比精确对应源图像素），把画面区以外的外框切掉。画面区坐标写在 `CollectionCards.tsx` 的 `StagePicture` 表里（`STAGE_PICTURE_416` / `STAGE_PICTURE_390`），数值是把 PNG 铺到 canvas 上逐像素扫出来的。
  - **为什么不用「按容器百分比」**：那套比例是按当时某个栏宽（176px）算死的，栏宽一改比例就失准、框立刻重新露出来——第一版就是这么翻车的。源图坐标 + `clip-path` 与栏宽解耦，栏宽随便改都不会露框。
  - `height` 百分比要同时满足「画面区铺满栏高」与「画面区盖满栏宽」（盖不满会在栏边露出底色，而露出来的正是被切掉的那一圈框）：416 家族 104.6%（画面区渲染宽 ≈158px ≫ 128px），390 家族 110%（≈128px，105% 只有 ≈122px 会露 3px 底色）。
  - **`clip-path` 只藏框、不挪画面 → 必须配一段位移**：裁切把上沿那圈框「藏」掉之后，画面并不会自动贴到栏顶，中间会留一条**等于上切高度的缝**（416 家族 ≈3.6px），表现就是海报栏顶一条露底色的空隙。所以 `<img>` 要同时给 `transform: translate(-画面区中心%, -上切%)`：纵向用上切百分比（相对 img 自身高度）把画面上沿顶到栏顶；横向对的是**画面区**的中心而非整图中心（390 家族的画区在源图里偏右，中心在 50.77%，按整图中心摆会左右偏)。
  > 验收口径：裁切后浏览器里可见的源图区域必须完全落在画面区内，画面区渲染宽 ≥ 海报栏宽，且画面区上沿与栏顶齐平（`gapTop === 0`，不留缝）。
- **卡面横图不能用 `object-cover`**（同 hover 浮层那条坑）：卡面族素材（`banner_*` 与活动横幅 `ep_event_*_banner`）是带硬边框的卡面，裁法统一走 `src/core/ui/primitives/banner-image.tsx` 的 `BannerImage`（线路图浮层那套 `top:-4.1% / height:113.5%`）。浮层和卡片共用一份实现，别再各写一遍。
- **主线的卡面横图仍然挂在卡片上**：`mainlineSet` 从线路图章节里取 `banner`（组内第一个带横幅的节点）→ 组 `banner` 字段，行浮层继续用它当预览图。

**主线分组怎么对上线路图章节（2026-11-14 修）**

主线卡片的章名、章图、横幅都来自 `mainline-topo.json` 的章节，而卡片单位是**目录树里的一组**——两者不是一对一：

- **关联键是篇目 id，不是组号**：章节里的每个节点都带 `storyId`（篇目 id），组里的每篇也有 id。用 id join（`useMainlineNodeInfo` 把拓扑摊成 `chapterByStoryId: Record<string, MainlineChapterRef>`，`story-groups.ts` 的 `joinMainlineChapter` 按组内篇目投票取章）才是可靠映射。
  > 组号与章号**算术对不上**：拓扑把两个「特别篇」插在中间（第 7 章是特别篇、第 11 章是第二特别篇），所以「第 N 组 = 第 N 章」的规律不成立。老实现用 `Number(group.id)+1` 去拼 `StoryChapter.N`，**章名整整差一位**（组 01 显示成「第二章」）；章节表也因为特别篇占号而不能反查。
- **一个组可能横跨两章 → 一章一卡**（2026-11-14 修）：目录 `06` 组里既有第六章正篇（19 篇 `stm06_*`）、又有特别篇（10 篇 `STm06x5_*`），而拓扑把它们算**两章**（chapter 6 与 chapter 7「特别篇 · 谜影的序曲」）。以前一组一卡 + 多数票 → 那张特别篇卡整章被吞掉（用户看不到这张卡，也少了 `chapter_stage_SP1` 竖图）。现在 `splitMainlineByChapter` 按章拆：组内每篇各自认章，认不出的按 id 前缀族回退（`stm06_05_a` → `stm06` 那章），一章一张卡，主线因此从 11 张变 12 张。
  - 章名**用数据原文**（拓扑 `label`）：那张卡叫「特别篇 / 谜影的序曲」。不自己拼「6.5」——数据包全文搜 `"6.5"` 零命中（章名表写「特别篇」、拓扑 `chapter` 是 7），「6.5」只是选章页 `MainlinePage.posterNo` 里为了模仿游戏写死的显示值，不该当成数据引用到档案库。代价：两张特别篇卡标题同名，靠副题区分。
- **序章接不上线路图**：拓扑从第一章起，`stm00_*` 落在**兜底**（`fallbackChapterTitle`）→ 章名「序章」、无侧图（该组走 `plain` 形态）。
- **海报栏底色跟卡片一致（白底）**：侧图栏底下铺 `bg-ss-card`（卡片自己的白底），不要用深蓝渐变。素材画面区自带透明像素（390 家族底部是软淡出），底下留深色会出现一条半透明的脏边；铺白底，淡出自然过渡进卡片。
- `scripts/verify-groups.ts` 里做了同一份旁证（离线读拓扑 + 同样的 join），章名/竖图/横图逐组打印，改规则先跑它。

**海报开关**

档案库页「收录 N 篇 · 共 M 篇」**统计条那一行行尾**的一个「**海报**」按钮（眼睛 / 闭眼图标，`aria-pressed` 表示当前是否显示海报）：

- **放在统计条行尾**，不放在分类切换条旁边：它属于「当前这一屏的显示偏好」，统计条本来就是这一屏的元信息行（收起多少组、多少篇）；挂在切换条旁会读成全局设置。实现是 `CollectionHeading` 的 `action` 插槽（页内操作位），页面把 `PosterToggle` 传进去。
- **全局一个开关，跨分类生效**（切到诺瓦异闻、心链都跟着当前状态走），**不记忆**（刷新回默认显示）——它属于「看图/纯文字」的临时偏好，记忆下来反而会让下次进来的人误判页面默认形态。
- 关闭时**所有卡片降级为 `plain`**（主线侧图、诺瓦卡面图一起收），卡片数、篇目列表、排序都不变。
- 按钮文案固定「海报」+ 图标，不写成「隐藏海报 / 显示海报」两句切换：那样会与 `aria-pressed` 打架（写着「隐藏海报」却报「已按下」），读屏用户会听反。
- **按钮与统计条胶囊必须等高**：两边同一套度量（`px-3 py-1 text-[13px] font-bold`，行盒同高 ⇒ 同为 27.5px）。描边**不要用 `ring`**：`ring` 是在盒子**外面**画的一圈 box-shadow（不影响布局），贴深蓝底上表现为上下各多 1px，视觉上比统计条高约 7%——「按钮比统计条高了一点」的观感就来自这里。要描边就用**内描边**（`inset` shadow），阴影则与胶囊用同一个 `shadow-game`，两者轮廓才完全一致。

**hover 浮层**（`src/core/ui/primitives/story-tooltip.tsx` 的 `StoryTooltip` + `preview-assets.ts` + `useHoverAnchor.ts`）：

浮层**只有一份实现**，线路图节点卡 `NodeTooltip` 与档案库行预览共用它：`fixed w-48`、`rounded-card bg-ss-deep/95`、白字、`shadow-pop` + `ring-white/20`、`backdrop-blur-sm`，内容顺序也是「16:9 图 → 编号 → 标题 → 简介 → 时间胶囊」。先做过白色卡片的版本，比深色卡更像侧栏表单、也更抢主角，所以回退到线路图那一套——**两处浮层长得一样，用户不必学两遍**。

> **不要给浮层加 `pointer-events-none`**（踩过的坑）：线路图原来那份没有，加了之后浮层不再接收鼠标——能悬停到浮层本身、点里面东西这两件事都没了。浮层盖住邻行是原设计的一部分。

> **不要再各写一份浮层**（踩过的坑）：档案库曾经自己实现过一个「长得像」的浮层，结果图框里的横幅 cropping 算法和 `NodeTooltip` 不一致，四边露出白线，用户第一句话就是「明明有完整的 tooltip 实现你非要重做一个，重做就算了还做的不一样」。改样式一律改 `StoryTooltip`。

定位：横向把中心夹在 `[EDGE_X, innerWidth - EDGE_X]`（`EDGE_X = 192/2 + 44`），整卡不出视口；纵向按触发元素顶部是否超过 `FLIP_MIN_TOP = 280` 决定弹上还是弹下。

素材两路，优先级 `item.preview`（按 id 推导）→ 组横幅 → 线路图节点横幅：

只有三族由篇目 id 推导出素材名，其余走兜底（宁可没有图，也不要破图）：

| 篇目 id | 素材名 | 例 |
| --- | --- | --- |
| `cg_{owner}_{n}` | `ep_character_{owner}{nn}` | `cg_103_01` → `ep_character_10301` |
| `stsp_{set}_{n}` | `banner_StorySet_{set}` | `stsp_11_02` → `banner_StorySet_11` |
| `cg_disc{id}` | `outfit_{id}_d` | `cg_disc4004` → `outfit_4004_d` |

- `cg_npc{owner}_{n}` 同属第一族，但**只放行实测有素材的所有者**（`NPC_OWNERS_WITH_EP = {'133'}`）。`npc172/173/174` 实测 404，是 NPC 路人 CG。新增所有者前先 HEAD 一把 URL。
- 实测分布：596 篇里 202 篇有按 id 推导的预览（旅人剧情 120/120、秘纹故事 24/24、诺瓦异闻 56/56）；主线 / 心链 / 委托 / 气泡 / 其它没有按 id 的素材。**活动剧情的预览图来自数据包对照表**——逐篇插图（`Icon/ActivityStory/ep_eventNN_MM`，游戏表里有的那些期次才有）与期次横幅都是 `catalog/activity-themes.json` 给的，不走 id 推导（篇目 id 的编号与素材编号并不一一对应，中间夹着战斗气泡条目）。逐篇图 404 或没有时，浮层退到该期的卡面横幅（`StoryTooltip` 的 `fallbackImage`）。
- **主线行靠线路图数据补**：`useMainlineNodeInfo()`（`useLibrary.ts`）把 `mainline-topo.json` 的节点摊平成 `nodeById`（含 `n.be` 分支），浮层拿 `code`（编号）、`title`/`desc`、`time`（游戏内时间）和 `banner`；同时把每个章节摊成 `chapterByStoryId`（篇目 id 小写 → `{chapter, label, name, image, banner}`），供主线卡片取章名、竖版章图与组横幅（见上文「主线分组怎么对上线路图章节」）。
- **线路图没收全的主线篇目**：`collections.json` 的主线有 **227** 篇，`mainline-topo.json` 只有 **154** 篇，**73 篇不在图里**（含整个序章 `stm00_*`，线路图从第一章起；还有 `stm01_08_b`、`stm02_02_c` 这类分支篇）。这些行**不编编号、不编时间**，浮层退化成「篇名 + 摘要（没有就写上级章名）」，图仍借该章横幅。新增章节时若线路图没跟上，表现就是这几行"差点东西"，不是 bug。
- 浮层是 `fixed`：卡片有 `overflow-hidden`，`absolute` 会被裁掉。
- 图片在固定的 `aspect-video` 框里铺满：浮层宽度固定，图高固定才能保证上/下翻边、左右夹边都在预算内；图没加载完先 `opacity-0`，`onError` 整块不渲染，不留破图占位。
- **卡面族素材（`banner_*` 与 `ep_event_*_banner`）不是纯插图，是带硬边框的「卡面」**（388×164，逐像素实测 `y=0..2` 深蓝、`y=3..4` 白线、`y=5..150` 插图、`y=151..152` 白线、`y=153..155` 深蓝、最底 `y=156..163` 投影留白；左右同理 `x=0..3 / 4..5 / 6..381 / 382..383 / 384..387`，且左右两列 alpha 为 0，往内一两列还是有抗锯齿的半透明）。所以图框里**不能用 `object-fit: cover` + `clip-path`**：`cover` 只把「源图边界」对齐图框，它不知道这 6px 边框要丢，16:9 的账算下来边角必然剩几个像素的白线 + 深蓝描边（实测 `#BEC0C5 → #0C1425`），换多少个百分比只是把误差挪个位置。
  > **判据是素材族，不是前缀**：活动横幅叫 `ep_event_11100_banner`，不叫 `banner_…`。只认 `banner_` 前缀会让它掉进 `object-cover` 那条路，素材上下那两道白线原样留在框里——就是用户报的「tooltip 有白色边框」。所以判定同时认「`banner_` 开头」与「`_banner` 结尾」（`story-tooltip.tsx` 的 `isCardFrameAsset`）。
- 裁法**就是线路图原来那一套，照抄，别重新推导**：`position:absolute; left:50%; top:-4.1%; height:113.5%; max-width:none; transform:translateX(-50%)`。素材 388×164 与图框 16:9（1.875:1）差不到 0.2%，横向本来就不用缩放；纵向放 113.5% 后上下各溢出约 6.2% 框高，恰好把 9px 描边 + 投影留白推到框外，再上提 4.1% 就对齐插图。
  > **教训（回归事故）**：曾经按上面那份像素实测另推了一套 `width/height: calc(103.7%/112.3%)` + `margin-left/-top` 的写法去"更精确"地裁，结果**线路图本来不露白边的浮层反而露了**，底边多出一条 `#D1D6E1` 冷灰线。上面那行像素实测只用来解释「为什么必须放大裁掉边框」，不是让你据此重算公式。
- 图框底色是**实心** `--color-ss-deep`（`#1d3a80`）：`rounded-[5px]` 的圆弧处素材盖不满，靠它兜底才不会透出浮层的半透明底。
- 非卡面素材（`ep_character_*` 254×131、`outfit_*_d` 502×222 等）四边就是画面本身，直接 `object-cover` 铺满。
- 验收口径：截浮层图后按像素扫图框四周，四条边紧贴图框内侧的第一列/行必须已经是画面像素，不能出现近白（`#F0..`）、冷灰（`#D1D6E1`）或描边蓝；同时不许出现「框内是深蓝底、图只占中间」的情况（那是 `object-contain` 做法的症状）。
- 标题是篇目名、编号只在有 `code` 时出现：浮层会压住旁边的卡头，不写名字分不清图属于哪一行。
- 用 `onMouseEnter` 而非 CSS `:hover`（要在卡片外渲染 `<img>`）；触摸设备不触发 `mouseenter`，窄屏天然没有浮层。滚动（`onWheel`）即收起，避免浮层停在旧坐标。



**分类切换条**八个分类（含兜底的「其它」）全部平铺、**不做「更多」折叠**——总数固定，塞进下拉框只多一次点击；窄屏整条横向滚动。`?kind=` 寻址可直接分享某个分类。


**与 §12.10 的边界**：合集页同样不写解释性文案。页脚的「数据来自本地目录/远程数据包」属于**数据溯源**而非实现说明——本项目不内置任何游戏数据，策展页把篇目重新编排后更像「我们提供的内容」，所以必须点明来源。这条豁免仅限溯源，不要推广成可以在别处写说明文字。

### 12.15 阅读器「剧情记录」卡：青色只给标题栏（2026-11-14 修）

**规则**：`ss-cyan → ss-cyan-deep` 这条青渐变在游戏里是**记录弹窗的标题栏**（§2 色板表：「图3 记录弹窗标题栏」）。阅读器的「剧情记录」卡里，**青渐变只能出现一次**——标题栏那条。

| 位置 | 视觉 | 说明 |
|---|---|---|
| 标题栏 | `bg-gradient-to-r from-ss-cyan to-ss-cyan-deep`，白字 + 定位针图标 + 右端「全文/播放」胶囊 | 与 `RecordDialog` 标题栏同规格 |
| 播放控制条 | **白底 + 下细线** `border-b border-ss-row-line bg-white` | 不再是第二条青渐变 |
| 控制按钮 | `bg-ss-tint` + `text-ss-primary-ink`，hover `bg-ss-tint-deep` | 白底上不能再用 `bg-white/15` + 白字 |
| 倍速胶囊 | `bg-ss-tint` + `border-ss-row-line`，选中态 `bg-white` + `text-ss-primary-deep` | |
| 状态文案 | `text-ss-ink-soft`（「播放中…」/「已暂停」/「已播完」） | |

- **不要卡中卡**：`PlayMode` 不再自带 `Card`（`shadow-pop` + `rounded-game`）——外层「剧情记录」卡已经是 `overflow-hidden rounded-game bg-white shadow-pop`，再套一层会出现双层阴影和内圈圆角线。
- 两条青条上下贴着会糊成一整块青色，且 `bg-white/15` 的白按钮在白底上直接消失——这是「样式不太对」的根因。
