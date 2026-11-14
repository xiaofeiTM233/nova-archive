import { cn } from '@/lib/cn'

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
