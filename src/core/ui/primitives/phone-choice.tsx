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

/** 短信选项面板（SetPhoneMsgChoice）：深蓝容器 + 纵向堆叠白色选项条目（实机为白底深字）。 */
export function PhoneChoicePanel(props: {
  options: string[]
  onPick?: (index: number) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-game border-2 border-ss-deep/80 bg-ss-deep p-2 shadow-pop animate-rise-in',
        props.className,
      )}
    >
      <div className="space-y-2">
        {props.options.map((opt, i) => (
          <button
            key={i}
            type="button"
            onClick={() => props.onPick?.(i)}
            className="block w-full rounded-card bg-white px-4 py-2.5 text-center text-sm font-bold text-ss-ink-strong shadow-game transition-colors hover:bg-ss-tint"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}
