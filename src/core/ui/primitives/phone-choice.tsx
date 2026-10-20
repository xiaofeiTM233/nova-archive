import { cn } from '@/lib/cn'

/**
 * 「正在输入」气泡 —— 规格取自实机 `imgs/SnowShot_2026-10-09_21-40-35-608.png`。
 *
 * 形态：**独立的一条消息气泡**（不是叠在别的气泡上的浮层），
 * 尺寸与普通气泡同高，内为三个实心圆点，两方都有：
 *
 * | side | 底色 | 圆点色 | 位置 |
 * |---|---|---|---|
 * | `recv`（对方） | `#F9F9F7` 白 | `#264277` 深藏青 | 左 |
 * | `send`（玩家） | `#4C74D3` 蓝 | `#F9F9F7` 白 | 右 |
 *
 * 尺寸：气泡 77×51px @ 机宽438 → 本应用 66×44px；
 * 三点各 8px、间距 5px → 6.8px / 4.3px；三点水平垂直居中。
 * 圆角与普通气泡一致（11px）。
 */
export function TypingBubble(props: { side?: 'recv' | 'send'; className?: string }) {
  const mine = props.side === 'send'
  return (
    <div
      className={cn(
        // 66×44 的气泡，三点居中
        'flex h-11 w-[66px] animate-rise-in items-center justify-center gap-[4.3px] rounded-bubble shadow-bubble',
        mine ? 'bg-ss-bubble-send' : 'bg-ss-bubble-typing',
        props.className,
      )}
      aria-label={mine ? '正在输入' : '对方正在输入'}
      role="status"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn(
            'size-[6.8px] animate-bounce rounded-pill',
            mine ? 'bg-ss-bubble-recv' : 'bg-ss-bubble-typing-dot',
          )}
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  )
}

/**
 * 短信选项面板（SetPhoneMsgChoice）—— 规格取自实机 `imgs/SnowShot_2026-10-09_21-41-27-464.png`
 * （1282×752，机身 437px 宽）。
 *
 * | 项 | 实机 | 本应用 |
 * |---|---|---|
 * | 条目白底 | 443×47 | 满宽 × 41px（`h-choice`，见下） |
 * | 条目间距 | 12px | `gap-2.5`（10px） |
 * | 容器内边距 | 10px | `p-2.5` |
 * | 容器描边 | 深藏青 2px | `border-2` |
 * | 条目文字 | 深藏青粗体居中 | `font-semibold text-ss-ink-strong text-center` |
 *
 * 关键点一：**条目必须是矮条**。实机单条仅 47px 高，早期实现用 `py-2.5`（上下各 10px +
 * 18px 行高 ≈ 44px 再加边框，看着像大卡片）偏厚重；这里收到 `py-1.5`。
 *
 * 关键点二：**条目要比同页气泡略矮**。同一张实机图里单行气泡高 48–49px，
 * 选项 47px，比值 ≈0.96 —— 游戏里选项本来就比气泡矮一点。
 * 本应用单行气泡约 43px，所以 `h-choice` 定为 41px（43 × 0.96），
 * 而不是照抄 47px（照抄会反过来高过气泡，用户实测反馈「选项过高了」）。
 *
 * 玩家侧头像由调用方（ChatFlow）在面板右侧渲染，本组件只画面板本身。
 */
export function PhoneChoicePanel(props: {
  options: string[]
  onPick?: (index: number) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-game border-2 border-ss-deep bg-ss-deep p-2.5 shadow-pop animate-rise-in',
        props.className,
      )}
    >
      <div className="flex flex-col gap-2.5">
        {props.options.map((opt, i) => (
          <button
            key={i}
            type="button"
            onClick={() => props.onPick?.(i)}
            className="h-choice block w-full rounded-card bg-white px-4 py-1.5 text-center text-sm font-semibold leading-tight text-ss-ink-strong shadow-game transition-colors hover:bg-ss-tint"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}
