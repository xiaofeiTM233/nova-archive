import { uiSpriteStyle } from '@/core/ui/primitives/ui-sprite'
import { cn } from '@/lib/cn'

/**
 * 「正在输入」气泡：底图用游戏精灵 + 三个跳动点。
 * 玩家侧（等待选回复）= `db_phone_chat_2`（蓝色无尾气泡，与实机截图一致）；
 * 对方侧 = `db_avg_phonethink`（白色思考气泡，左上带圆形小尾）。
 */
export function TypingBubble(props: { side?: 'recv' | 'send'; className?: string }) {
  const recv = props.side === 'recv'
  return (
    <div
      className={cn('flex items-center justify-center gap-1.5', props.className)}
      style={uiSpriteStyle(recv ? 'db_avg_phonethink' : 'db_phone_chat_2', recv ? '#ffffff' : '#3f6fd6')}
      aria-label="正在输入"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn(
            'size-1.5 animate-bounce rounded-pill',
            recv ? 'bg-ss-ink-faint' : 'bg-white/90',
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
