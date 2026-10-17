import { uiSpriteStyle } from '@/core/ui/primitives/ui-sprite'
import { cn } from '@/lib/cn'

/**
 * 「正在输入」气泡：游戏做法是「无尾气泡底 + 叠三枚 zs_phone_point 点」
 * （见 Avg_5_Phone.prefab：imgChatBg + imgPoint1/2/3）。
 * 玩家侧用蓝气泡 `db_phone_chat_2`，对方侧用白气泡 `db_avg_phone_chat_2`。
 */
export function TypingBubble(props: { side?: 'recv' | 'send'; className?: string }) {
  const recv = props.side === 'recv'
  return (
    <div
      className={cn('flex items-center justify-center gap-1.5', props.className)}
      style={uiSpriteStyle(
        recv ? 'db_avg_phone_chat_2' : 'db_phone_chat_2',
        recv ? '#ffffff' : '#3f6fd6',
      )}
      aria-label="正在输入"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-[9px] animate-bounce"
          style={{ ...uiSpriteStyle('zs_phone_point'), animationDelay: `${i * 0.15}s` }}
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
            className="block w-full text-center text-sm font-bold text-ss-ink-strong transition-[filter] hover:brightness-95"
            style={uiSpriteStyle('db_phone_chat_3', '#ffffff')}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}
