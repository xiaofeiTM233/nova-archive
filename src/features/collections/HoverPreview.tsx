import { useState } from 'react'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { cn } from '@/lib/cn'

/**
 * 卡片行的 hover 预览浮层。
 *
 * 三条约束决定了这个实现形态：
 *
 * 1. **不改变布局**：浮层是 `fixed` 定位，用 `getBoundingClientRect` + `translate` 贴着触发元素摆。
 *    卡片墙是 CSS multi-column（`columns-*`），向文档流里插一个 `absolute` 浮层会被列宽参与计算、
 *    把瀑布流挤变形，所以只能脱离文档流。
 * 2. **不穿透容器**：卡片有 `overflow-hidden`（圆角壳），浮层要是被渲染在卡片内部会被裁掉。
 *    这里靠 `fixed` 逃出裁剪，不依赖任何祖先的 `overflow`。
 * 3. **不抢点击**：`pointer-events-none`——浮层盖在别的行上时仍然能点到下面那一行。
 *
 * 图片按自然尺寸显示（`max-w`/`max-h` 封顶），不做 `object-cover` 裁切：
 * 主线竖版海报（416×616）、CG 立绘、故事集横幅三种比例差得很远，裁切会切掉人物。
 * 三者自然尺寸差得也多（`ep_character_10301` 只有 254×132，`outfit_4004_d` 502×222），
 * 所以再给一个 `min-w`：小图放大到统一视宽，大图封顶，视觉重量才一致。
 */
export function HoverPreview(props: { asset: string | null; anchor: DOMRect | null; label?: string }) {
  const { asset, anchor, label } = props
  if (asset === null || anchor === null) return null

  // 贴右侧：预览图放在行的右边，纵向与行居中对齐；靠近视口右缘时翻到左边
  const GAP = 12
  const BOX_W = 380
  const flip = anchor.right + GAP + BOX_W > window.innerWidth
  const left = flip ? anchor.left - GAP - BOX_W : anchor.right + GAP
  const top = anchor.top + anchor.height / 2

  return (
    <div
      className="pointer-events-none fixed z-50"
      style={{ left: Math.max(8, left), top, transform: 'translateY(-50%)' }}
      aria-hidden
    >
      <div className="overflow-hidden rounded-game border border-ss-card-border bg-white shadow-pop">
        {/* key 换图即重建 <img>：加载态随之归零，不用 effect 去 setState */}
        <PreviewImage key={asset} asset={asset} boxWidth={BOX_W} />
        {/* 图下标注篇目名：浮层会压住旁边卡片的卡头，不写字会分不清图属于哪一行 */}
        {label !== undefined && label !== '' && (
          <div className="max-w-[380px] truncate border-t border-ss-card-border/70 px-2.5 py-1.5 text-[11px] text-ss-ink-soft">
            {label}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * 一张预览图。加载完成前保持透明（避免半张图闪出来），失败则整块不渲染
 * ——hover 没有反馈好过一个破图框。
 *
 * 尺寸只由**宽度**决定（`width` 属性 + `w-full` + `h-auto` 等比缩放），不设 `max-h`：
 * 一旦同时有固定宽度和固定最大高度，竖图（主线海报 416×616）会被 `object-contain`
 * 缩进一个与元素盒不等高的区域，外层 `overflow-hidden` 再按盒子裁，就会出现「图被切一半、
 * 底下的标签压到下一行」。宽定高不定，比例永远是对的。
 * `ep_character_*` 原图只有 254px 宽，按 380 显示是整数倍放大，不会糊得难看。
 */
function PreviewImage(props: { asset: string; boxWidth: number }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return null

  return (
    <img
      src={enneadAssetUrl(props.asset)}
      alt=""
      width={props.boxWidth}
      className={cn('block h-auto w-full transition-opacity duration-150', loaded ? 'opacity-100' : 'opacity-0')}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  )
}
