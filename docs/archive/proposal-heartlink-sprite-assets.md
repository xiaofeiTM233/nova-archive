# 心链手机界面改用游戏内素材精灵

> **归档留档**（原 `.trae/documents/heartlink-sprite-assets.md`）。
> **已被回退**：提案全部改动由 `ad212cc revert(heartlink): 回退全部精灵化改动，恢复到纯 CSS 画法` 撤销，
> 气泡/正在输入/选项条现为纯 CSS 画法（见 [`ui-spec.md`](../ui-spec.md) §7）。九宫格 `m_Border` 元数据与 ennead 素材 API 两部分发现仍有效。
> 精灵清单与裁剪做法已并入代码（`src/core/assets/`）。

## Summary

把「心链」页手机界面里**目前用 CSS 画出来**的元素（气泡、正在输入气泡、选项面板、按钮等），换成**游戏原生精灵图**；精灵**不打包进仓库**，运行时按名字走既有素材 API `https://api.ennead.cc/stella/assets/{名字}.png` 引用。

范围（用户已定）：**只做心链手机界面**，不动阅读器/主线/其他页。

## Current State Analysis

### 现有实现（全部是 CSS 画的）
| 元素 | 文件 | 现状画法 |
|---|---|---|
| 手机外框 / 状态栏 / 刘海 | [phone-frame.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/phone-frame.tsx) | `border-8 border-ss-deep` + `rounded-phone` + flex 排的状态栏 |
| 收到/发出气泡 | [chat-bubble.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/chat-bubble.tsx) | `rounded-bubble bg-white / bg-ss-primary` + `shadow-game`，尾巴已去掉（`tail=false`） |
| 正在输入气泡 | [phone-choice.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/phone-choice.tsx#L4-L22) | `rounded-game bg-ss-primary` 方块 + 3 个 `animate-bounce` 白点 |
| 选项面板容器 / 条目 | 同上 `PhoneChoicePanel` | 深蓝容器 + 白底 `rounded-card` 条目 |
| 联系人行 | [contact-row.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/contact-row.tsx) | `rounded-card` + 渐变底 + 自绘角标 |
| 通讯标题栏 / 话题胶囊 / 电源键 | [HeartlinkPage.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/features/heartlink/HeartlinkPage.tsx) | CSS 色块 + 手绘 SVG 图标 |

### 素材侧（已核实）
- **切好的精灵**：`f:\Backup\解包\nova\SpriteAtlas\SpriteAtlas_{Db,Btn,Tab,Ico_1,Ico_2,Battle}\out\` 共 **2162 张**，文件名 = Unity 精灵名。
- **素材 API 可用**：`https://api.ennead.cc/stella/assets/{名字}.png` 实测全部 **200**（`db_phone_chat_1/2/3`、`db_avg_phone_chat_1/2`、`db_avg_phonethink`、`db_phone_emoji`、`btn_phone_list` 等 12 个名字逐个验证通过）。
- **九宫格元数据存在**：AssetRipper 导出工程里有每个精灵的 `.asset`（YAML `Sprite`），形如
  `ui_commonex\assetbundles\ui\commonex\atlas_png\08_db\db_phone_chat_1.asset`，字段 `m_Rect{width,height}`、**`m_Border{x=left, y=bottom, z=right, w=top}`**、`m_Pivot`。
  例：`db_phone_chat_1` = 115.92×104，border(左29.92 / 下38 / 右44 / 上40)。
  **所以九宫格边界不用手量，可以直接从元数据导出。**
- **游戏原生布局参考**（prefab，可用于确认「哪个精灵用在哪」）：
  - `ui_phone\assetbundles\ui\phone\PhonePanel.prefab`（手机主面板，1.97MB）
  - `ui_avg\assetbundles\ui\avg\Avg_5_Phone.prefab`（剧内手机：节点名含 `imgChat / imgBg / imgMsg / goChatItem / goLeft / rtMsg / goLeftHead / imgHeadBg` 等，即消息条结构）
  - `ui_avg\...\editor\cmdgrid_phone\SetPhoneMsg.prefab` / `SetPhoneThinking.prefab` / `cmdgrid_choice\SetPhoneMsgChoiceBegin.prefab`

### 已确认可用的关键精灵
| 精灵名 | 尺寸 | 内容 |
|---|---|---|
| `db_phone_chat_1` | 116×104 | 蓝气泡**带尾巴**（右下角） |
| `db_phone_chat_2` | 112×104 | 蓝气泡**无尾巴** |
| `db_avg_phone_chat_1` | 101×106 | 白气泡**带尾巴**（左下角） |
| `db_avg_phone_chat_2` | 93×106 | 白气泡**无尾巴** |
| `db_avg_phonethink` | 153×139 | 「正在输入」思考气泡（白底 + 左上圆形小尾） |
| `db_common_bubblearrow` | 28×16 | 独立气泡箭头 |
| `btn_phone_list` / `btn_phone_list_press` | — | 「列表」按钮两态 |
| `btn_phone_close` / `btn_stage_phone_close` | — | 电源/关闭按钮 |
| `zs_phone_dark` / `zs_phone_light` | 129×34 | 底部 Tab 胶囊两态 |
| `tab_favor_phone_01/02/03` | — | 底部 Tab 三枚（通讯/邀约/邮寄）图标 |
| `icon_phone_pin/pinned/search/new/list_1/list_2/done/ing/group/anonymity` | — | 列表行与工具图标 |
| `db_friend_*`（frame/head/name_1/signature/bluedi/title） | — | 联系人卡零件 |

## Proposed Changes

### 1. 新增精灵静态表 `src/core/assets/ui-sprites.ts`
从 `.asset` 元数据一次性导出**本次用到的**精灵（约 15~25 个），固化成静态常量（与 [catalog.ts](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/assets/catalog.ts) 同风格，更新时手动重跑）：

```ts
export interface UiSprite {
  name: string          // 精灵名 → ennead 文件名
  width: number         // m_Rect.width
  height: number
  border: [number, number, number, number] // 左 下 右 上（来自 m_Border）
}
export const UI_SPRITES: Record<string, UiSprite> = { ... }
```

取舍：**只收本次用到的**，不把 683 个全搬进来（避免无意义的大表）。

### 2. 渲染工具：九宫格精灵组件
新增 `src/core/assets/UiSpriteBox.tsx`（或放进现有 primitives 目录）：
- 入参：精灵名、可选 `className`、children、`repeat?: 'stretch'`（默认为九宫格拉伸）
- 用**内联 style**：`backgroundImage: url(enneadAssetUrl(name))` + `borderImageSource` + `borderImageSlice: \`${top} ${right} ${bottom} ${left} fill\`` + `borderWidth: 0`
- 底部垫一层 CSS 兜底色（`backgroundColor` 与精灵主色同色）→ 精灵加载失败也不会露出透明窟窿

### 3. 逐元素替换（心链手机界面）
| 元素 | 换成 | 落点 |
|---|---|---|
| 收到气泡（**run 末条**，带尾） | `db_avg_phone_chat_1` | `ChatBubble` recv |
| 收到气泡（**run 中间条**，无尾） | `db_avg_phone_chat_2` | `ChatBubble` recv |
| 发出气泡（**run 末条**，带尾） | `db_phone_chat_1` | `ChatBubble` send |
| 发出气泡（**run 中间条**，无尾） | `db_phone_chat_2` | `ChatBubble` send |
| 「正在输入」气泡 | `db_avg_phonethink` + 三个跳点（保留现有动画） | `TypingBubble` |
| 选项面板容器 / 条目 | 从 `SetPhoneMsgChoiceBegin.prefab` 反查精灵名后替换 | `PhoneChoicePanel` |
| 手机外框 / 状态栏 | 从 `PhonePanel.prefab` 反查（候选 `zs_phone_dark/light`、`ui_big_sprites`） | `PhoneFrame` |
| 「话题 N」胶囊 | `btn_phone_list` / `btn_phone_list_press` | `ChatHeader` |
| ⏻ 电源键 | `btn_phone_close` | `HeartlinkPage` 顶部 |
| 列表行角标/图标 | `icon_phone_*` | `ContactRow` |

**「哪个精灵用在哪」的确定方法**（实现时执行，不靠猜）：读 `PhonePanel.prefab` / `Avg_5_Phone.prefab` / `SetPhoneMsg*.prefab` 里各 `Image` 组件的 `m_Sprite` 引用，用同名 `.asset.meta` 的 `guid` 反查精灵名；对不上的（AssetRipper 合成 guid）则按节点名 + 尺寸就近匹配精灵表，并在提交说明里记录。

### 4. 气泡尾巴规则（按游戏，纠正我此前的误判）
`ChatBubble` 增加 `tail?: boolean`（已有）→ 改为**按 run 位置**决定用哪张精灵：
- 同一发送者连续消息的**最后一条** → 带尾精灵
- 中间条 → 无尾精灵
沿用现有 `isRunEnd()` 判定（[HeartlinkPage.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/features/heartlink/HeartlinkPage.tsx#L345-L358)）。

### 5. 提交分批
1. `ui-sprites.ts` 静态表 + `UiSpriteBox` 工具（不接入页面，零影响）
2. 气泡（收/发 × 带尾/无尾）+ 尾巴规则
3. 正在输入气泡
4. 选项面板
5. 手机外框 / 通讯标题栏 / 列表行 / 话题胶囊 / 电源键
6. `docs/ui-spec.md` 同步

## Assumptions & Decisions

### ⚠️ 与用户先前选择的一处偏差（请评审时确认）
用户在提问中选了「**只用固定尺寸，不拉伸**」。但随后的探索发现：**每个精灵的九宫格边界（`m_Border`）在 AssetRipper 导出的 `.asset` 里是可读的**，不需要我手量像素。因此本方案改用**九宫格拉伸**（`border-image`）：
- 理由：气泡/选项条的宽度必须随中文文本长度变化（差十几倍），固定尺寸会导致「短句留大片空白、长句文字溢出」；而九宫格有精确边界后**圆角与尾巴完全不变形**，且**不需要任何手工测量**。
- 若你仍要固定尺寸：把第 2/3 节里的 `borderImage` 换成 `background-size: 100% 100%`（变形但简单），其余不变。

### 其他决定
- 不往仓库里放任何游戏图片，一律走 ennead 素材 API（与前次架构一致）。
- 精灵清单按需固化，不整表搬运 683 个。
- 手机界面以外的页面本次不动。

## Verification

1. `npm run dev` → 打开 `/heartlink`，核对：气泡（白/蓝 × 末尾带尾/中间无尾）、正在输入气泡、「话题 N」胶囊、电源键、选项面板的精灵是否正确、有无拉伸变形或错位。
2. 逐张对比游戏实机截图 `imgs/SnowShot_2026-10-09_21-40-35-608.png`、`21-41-01-153.png`、`21-41-27-464.png`。
3. 断网/精灵 404 场景：确认兜底色生效、不出现透明窟窿（临时把某一精灵名改错验证）。
4. `/style` 演示页确认未被动坏。
5. 每批提交后跑 `npx tsc --noEmit -p tsconfig.app.json`。
