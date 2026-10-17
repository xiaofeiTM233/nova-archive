# 心链界面 · 游戏内实际样式对齐

> **归档留档**（原 `.trae/documents/heartlink-game-style-alignment.md`）。
> **结论已并入**：8 项对齐结论全部并入 [`ui-spec.md`](../ui-spec.md) §7；其中
> 底部 Tab 后来按用户决定移除（本方案当时的决定是「只做视觉不做切换」）；
> 头像取样规则后改为 ennead 立绘。cn.ts 自定义令牌登记约束见 ui-spec §11。

## Context（为什么改）

心链页 `HeartlinkPage` 用一组手机 UI 原语（手机外框 / 联系人行 / 气泡 / 选项面板）复刻游戏《Stella Sora》的手机界面，但初版是凭 `docs/ui-spec.md` 的令牌级推断实现的，与实机截图存在明显偏差：选项按钮底色反了、通讯标题栏用了蓝底白字、联系人行做成了胶囊、底部 Tab 完全缺失。

用户提供 3 张实机截图（`imgs/SnowShot_2026-10-09_21-41-27-464.png` 短信选项面板、`21-41-01-153.png` 与 `21-40-35-608.png` 心链聊天特写），要求**按游戏实际样式对齐**。

**用户已拍板的 4 个决定：**
1. 范围：**全面对齐**（下述 8 项全做）
2. 未读徽章：数据包无「未读」状态，**只保留数字徽章**、改成头像左上的蓝色圆角方块，**不凭空造红色「!」**
3. 聊天区背景：**保持现状纯浅蓝底**，不做模糊场景图 / 气泡水印
4. 底部 Tab：**只做视觉还原，不做切换逻辑**

## 改动清单

### 1. 令牌层

- `src/index.css`：新增 `--radius-bubble: 18px`（气泡大圆角）、`--color-ss-online: #4ec07d`（头像认证绿勾，现有色板无绿色）。其余全部复用现有 `ss-*` 令牌。
- `src/lib/cn.ts`：`rounded` classGroup 增加 `'bubble'`。**必须**——自定义圆角令牌不登记，`rounded-bubble` 与其他圆角类不被判为同组，覆盖会静默失效（`LineTag` 胶囊圆角事故的同款根因，见 [cn.ts](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/lib/cn.ts#L4-L18) 顶部注释）。

### 2. 手机外框

[phone-frame.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/phone-frame.tsx)：仅新增可选 `footer?: ReactNode`（底部 Tab 槽位），根节点改 `flex flex-col`、footer `shrink-0`。省略 `footer` 时渲染与现状完全一致 → **StylePage 零改动**。

### 3. 新增 primitive：`PhoneTabBar`

新建 `src/core/ui/primitives/phone-tabbar.tsx`，导出 `PhoneTabBar`：三胶囊 = 通讯（`bg-ss-deep` 实心、白图标白字、右上红点）/ 邀约 · 邮寄（白底胶囊、深藏青线性图标与字）。**不可点**（不传 `onClick`，`aria-hidden`），纯视觉还原。该项正是 `docs/ui-spec.md` 第 35/47 行登记的待补组件。

### 4. 联系人行

[contact-row.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/contact-row.tsx)：

| 项 | 现状 | 改为 |
|---|---|---|
| 形状 | `rounded-pill` 胶囊 | `rounded-card` 圆角矩形 |
| 列表底 | 透明 + `space-y-0.5` | 容器 `bg-ss-tint-deep` + 行间 `divide-y divide-white/70` |
| 选中行 | `bg-ss-primary` 白字 | `bg-gradient-to-br from-ss-primary to-ss-primary-deep`，**文字保持深藏青**（实机如此，不白字）|
| 徽章 | `bg-ss-pink` pill，头像右上 | `bg-ss-primary` 圆角方块，头像**左上**（沿用 `badge` 数字）|
| 选中行右端 | 图钉 | 白色圆底 + 白气泡图标的会话标记（新增可选 `showChatMark?: boolean`）|

旧 `pinned` / `hue` / `className` props 全保留，StylePage 不破。

### 5. 聊天气泡

[chat-bubble.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/chat-bubble.tsx)：气泡圆角 `rounded-game`(10px) → `rounded-bubble`(18px)；`showAvatar === false` 时**渲染等宽透明占位而非卸载**，否则逐条播放时后到的消息会让前一条气泡横向跳动 44px。

### 6. 选项面板

[phone-choice.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/core/ui/primitives/phone-choice.tsx)：条目由「深蓝底 + 白字」改为 **`bg-white` + `text-ss-ink-strong` 粗体居中 + `rounded-card`**；外层深蓝容器保留。面板靠右而非铺满 —— 由 ChatFlow 包一层 `flex justify-end` + `max-w-[80%]`。`TypingBubble` 保持不动。

### 7. 心链页面

[HeartlinkPage.tsx](file:///e:/文档/WorkBuddy/2026-10-07-00-56-19/nova-archive/src/features/heartlink/HeartlinkPage.tsx)：

- 左 PhoneFrame：标题栏由「蓝色渐变条 + 白字」改为 **浅蓝底 + 深藏青粗体「通讯」+ 右侧淡色水印**；列表容器改造；底部接 `<PhoneTabBar/>`。
- 右 PhoneFrame 的 `ChatHeader`：删掉名称旁的 ✦ 星饰，改为头像左下角**绿色对勾徽章**；右侧加一枚「列表」描边胶囊（纯视觉）。
- `ChatFlow` 头像分组：新增纯函数 `isRunEnd(history, i)` —— 向后找最近一条可见行，若是同 side + 同 speakerId 的 `talk` 则为「非末条」，遇到 choice/scene/wave/end 或不同发送者则为「末条」；只有末条 `showAvatar`。**实机即此规则**（见 21-40-35：`你好`/`我是鸢尾` 中仅后者带头像）。贴纸行同规则。
- 第 393 行手写的「已选回复」内联气泡改为复用 `<ChatBubble side="send" showAvatar={false}>`，避免圆角/尾巴改动漏改这一处。
- 页面右上角（h1 行右侧）加描边 ⏻ 电源键。

### 8. 文档同步

`docs/ui-spec.md` 第 35 / 47 / 56-57 行：标记 `PhoneTabBar` 已实现、更新选项面板与标题栏结论。

## 待你拍板的两处

1. **气泡小尾巴**（唯一读图分歧点）：现状是气泡角上 `rotate-45` 的菱形小方块尾巴；我从三张截图看气泡都像**无尾巴的纯大圆角矩形**，但 `docs/ui-spec.md` 第 57 行记录「ChatBubble 已补尾巴」。三种做法：
   - **C（默认）**：加 `tail?: boolean`（默认 `true`）——心链传 `false`，零回归、可回退，代价是多一个 props；
   - A：保留尾巴，加大圆角后需重调偏移；
   - B：直接删除尾巴，并同步改 ui-spec 结论。
2. **⏻ 电源键行为**：默认映射「返回首页」；不想要行为就改成纯装饰。「列表」按钮默认纯视觉不可点。

## 提交批次（每批可运行，按模块小步提交）

1. 令牌：`index.css` + `cn.ts`
2. `PhoneFrame` 加 `footer` + 新建 `phone-tabbar.tsx`（暂不接入页面，零影响）
3. `ContactRow` 卡片化 / 徽章 / 会话标记 + 列表容器 + 通讯标题栏 + 接 TabBar
4. `ChatBubble`（圆角 + 头像占位 + 尾巴定论）+ `ChatFlow` run-end 分组
5. `ChatHeader` 绿勾 + 「列表」按钮 + `PhoneChoicePanel` 白条目靠右 + 页面 ⏻
6. `docs/ui-spec.md` 同步（+ `StylePage` 若有必要的微调）

## 验证

- `npm run dev` → 打开心链页，对照 3 张截图逐条核对上述 8 项：标题栏配色、联系人卡形状/选中态/徽章位置、底部三胶囊、聊天头绿勾与「列表」、**选项白底深字**、气泡圆角、连续消息头像分组。
- 打开 `/style` 演示页确认未被改坏（旧 props 全保留）。
- 用浏览器子代理实际点一遍：切换联系人 → 切换「第N话」→ 播放/暂停/跳过/重播 → 点选选项，确认交互与视觉都正常。
