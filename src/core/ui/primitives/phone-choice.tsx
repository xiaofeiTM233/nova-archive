import { cn } from '@/lib/cn'

/**
 * 「正在输入」气泡：蓝色圆角方块 + 三点。
 * 注：曾改用游戏精灵（无尾气泡底 + zs_phone_point 三点），因气泡尺寸/形状对不上已回退为 CSS 画法。
 */
export function TypingBubble(props: { className?: string }) {
  return (
    <div
      className={cn(
        'flex w-16 items-center justify-center gap-1.5 rounded-game rounded-br-sm bg-ss-primary px-3 py-3 shadow-game',
        props.className,
      )}
      aria-label="正在输入"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-bounce rounded-pill bg-white/90"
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
