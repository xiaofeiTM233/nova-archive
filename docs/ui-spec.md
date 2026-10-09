# 视觉规格表（ui-spec）

> 取样来源：2026-10-09 游戏截图 ×6。实现落点：`src/index.css`（令牌）+ `src/core/ui/primitives/*`。
> 本表保证「还原有据可查」：每个令牌都能对应到截图；后续新截图继续追加条目。

## 1. 全局

| 项 | 规格 | 落点 |
|---|---|---|
| 字体 | 圆润黑体（游戏内置字体待用户提供），当前以系统黑体族替代 | `--font-ui` / `--font-story` |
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
| 图1 | 心链手机：通讯录 + 聊天 | `PhoneFrame`、`ContactRow`、`ChatBubble`；`PhoneTabBar` 待补 |
| 图2 | 主线剧情拓扑：时间轴 + 节点卡 + 性格环 | `TimePill`、`TopoNode`（story/battle/final）；布局与性格环在 Phase 3 |
| 图3 | 记录弹窗 | `RecordDialog` |
| 图4 | 旅人百科：侧栏 + 搜索 + 内容卡 | 令牌级还原；组件随图鉴模块（暂缓） |
| 图5 | 旅人默契：Pill 选项卡 + 表单卡 | `PillTabs`；档案卡随角色档案（暂缓） |
| 图6 | 任务页 | 令牌级还原；不属本工具范围 |

另实现跨页通用的 `PageBanner`（返回钮 + 📍旗标标题 + 主页钮）。

## 4. 待补

- 游戏字体文件（当前系统黑体替代）
- 手机底部 Tab（通讯/邀约/邮寄）组件 `PhoneTabBar`
- 头像/立绘资源到位后，`ContactRow`/`ChatBubble` 的色块占位换成真实图
- 拓扑图连线样式（浅蓝细线 + 圆点节点，Phase 3 与 DAG 布局一起实现）
