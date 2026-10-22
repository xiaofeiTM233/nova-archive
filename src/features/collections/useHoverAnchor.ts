import { useState } from 'react'

/**
 * 给一行绑定 hover 预览的辅助 hook：返回锚点矩形与要传给触发元素的事件处理。
 *
 * 用 `onMouseEnter` 而不是 CSS `:hover`：浮层在卡片外，需要把锚点坐标交给 React 渲染，
 * CSS 做不到（`::after` 也没法放 `<img src>`）。
 * 触摸设备不触发 `mouseenter`，因此窄屏天然没有浮层。
 *
 * 单独成文件是为了满足 `react-refresh/only-export-components`（hook 与组件分居两个文件，
 * HMR 才不会退化为整页刷新）。
 */
export function useHoverAnchor() {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)

  return {
    anchor,
    triggerProps: {
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => setAnchor(e.currentTarget.getBoundingClientRect()),
      onMouseLeave: () => setAnchor(null),
      // 滚动时直接收起，避免浮层停在旧坐标上
      onWheel: () => setAnchor(null),
    },
  }
}
