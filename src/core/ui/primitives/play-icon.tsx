import { enneadAssetUrl } from '@/core/assets/cdn'
import { cn } from '@/lib/cn'

/**
 * 播放控制条的图标（游戏内 AVG 控件图标）。
 *
 * ## 为什么不用 CSS mask 染色
 * 游戏图标是**白色系**（为深色底设计）。浅底按钮上想把它变成深蓝，最初用
 * `mask-image` + `background-color` 染色，但在部分环境下 mask 不渲染 → 图标整个消失。
 *
 * 现在统一策略：**按钮一律深底（游戏原生的深蓝），图标直接用原图**。
 * 这样既不需要染色，也和游戏内 AVG 控制条一致。
 *
 * 尺寸由 `className` 覆盖（默认 h-5 w-5 = 20px）。
 * 注意：小图标（如 `btn_icon_reset` 的细环形箭头）在 16px 下线条只剩约 2px，
 * 视觉上几乎不可见，所以不要往 16px 以下压。
 */
export function PlayIcon(props: { name: string; className?: string }) {
  return (
    <span
      className={cn('block h-5 w-5', props.className)}
      style={{
        backgroundImage: `url("${enneadAssetUrl(props.name)}")`,
        backgroundSize: 'contain',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
      aria-hidden
    />
  )
}
