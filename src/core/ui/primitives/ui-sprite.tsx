import type { CSSProperties, ReactNode } from 'react'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { UI_SPRITES, UI_SPRITE_SCALE } from '@/core/assets/ui-sprites'
import { cn } from '@/lib/cn'

/**
 * 游戏精灵的 CSS 样式：
 * - 九宫格精灵 → `border-image` 拉伸（圆角与尾巴不变形），切片用精灵原始像素，
 *   目标边框宽度按 `UI_SPRITE_SCALE` 缩放，元素尺寸仍可随内容自由变化；
 * - 非九宫格（border 全 0）→ 普通背景图，`contain` 居中不变形。
 *
 * 注意：**不要在这里加 backgroundColor**。精灵的阴影/边缘是半透明像素，
 * 底色会从这些地方透出来，看起来像气泡多了一层色块。
 */
export function uiSpriteStyle(name: string): CSSProperties {
  const sprite = UI_SPRITES[name]
  const url = `url("${enneadAssetUrl(name)}")`
  const border = sprite?.border
  if (sprite === undefined || border === undefined || border.every((v) => v === 0)) {
    return {
      backgroundImage: url,
      backgroundSize: 'contain',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    }
  }
  const [left, , right] = border
  const k = UI_SPRITE_SCALE
  // 竖向不切片：整张图等比缩放到 min-height（圆角与烘焙阴影随高度等比放大，不变形）；
  // 横向切左右两刀，中间留空隙随文字宽度拉伸。
  return {
    minHeight: `${sprite.height * k}px`,
    borderStyle: 'solid',
    borderWidth: `0 ${right * k}px 0 ${left * k}px`,
    borderImageSource: url,
    borderImageSlice: `0 ${right} 0 ${left} fill`,
    borderImageRepeat: 'stretch',
  }
}

/** 直接用精灵作底的盒子（九宫格可拉伸，children 落在 border-width 内边距里）。 */
export function UiSpriteBox(props: {
  name: string
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  return (
    <div
      className={cn('box-border', props.className)}
      style={{ ...uiSpriteStyle(props.name), ...props.style }}
    >
      {props.children}
    </div>
  )
}
