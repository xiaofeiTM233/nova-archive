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
  if (border === undefined || border.every((v) => v === 0)) {
    return {
      backgroundImage: url,
      backgroundSize: 'contain',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    }
  }
  const [left, bottom, right, top] = border
  const k = UI_SPRITE_SCALE
  return {
    borderStyle: 'solid',
    borderWidth: `${top * k}px ${right * k}px ${bottom * k}px ${left * k}px`,
    borderImageSource: url,
    borderImageSlice: `${top} ${right} ${bottom} ${left} fill`,
    borderImageRepeat: 'stretch',
  }
}

/**
 * 精灵**铺满容器**样式（`background-size: 100% 100%`），不做九宫格。
 *
 * 用于气泡/选项条这类尺寸随文字变化的元素：元素尺寸完全由 CSS 内边距 + 文字决定，
 * 精灵按自身比例整体缩放（而不是切九宫格），圆角与尾巴的大小自然跟着元素尺寸走，
 * 不会出现「border-width 既是圆角又是内边距」导致的留白过大 / 圆角被压扁。
 */
export function uiSpriteFillStyle(name: string): CSSProperties {
  return {
    backgroundImage: `url("${enneadAssetUrl(name)}")`,
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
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
