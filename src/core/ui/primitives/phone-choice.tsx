import { cn } from '@/lib/cn'

/**
 * 「正在输入」气泡 —— 规格取自实机 `imgs/SnowShot_2026-10-09_21-40-35-608.png`。
 *
 * 实机形态（不是蓝色气泡，也不是叠在别的气泡上的浮层）：
 * - **独立的一条消息气泡**，位于**对方一侧（左）**，带对方头像；
 * - 填充是比普通白气泡略暗的灰白 `#E5E5E3`（普通气泡是 `#F9F9F7`）；
 * - 内部是**三个深藏青实心圆点** `#152944`（不是白色跳点、不是描边圆）；
 * - 气泡 77×51px @ 机宽438 → 换算本应用 66×44px；
 * - 三点各 8px、间距 5px → 换算 6.8px / 4.3px；
 * - 三点在气泡内**水平垂直都居中**（左右各留 20~21px，上下 24/19px）；
 * - 圆角与普通气泡一致（12.5px @ 438 → 11px）。
 *
 * 与早期实现的差别：早期是"蓝色圆角方块 + 白色跳点 + 按发送方左右浮动"，
 * 与实机不符（那是另一款 IM 的常见画法，不是本游戏的）。
 */
export function TypingBubble(props: { className?: string }) {
  return (
    <div
      className={cn(
        // 66×44 的气泡，三点居中
        'flex h-11 w-[66px] items-center justify-center gap-[4.3px] rounded-bubble bg-ss-bubble-typing shadow-bubble animate-rise-in',
        props.className,
      )}
      aria-label="对方正在输入"
      role="status"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-[6.8px] animate-bounce rounded-pill bg-ss-bubble-typing-dot"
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
