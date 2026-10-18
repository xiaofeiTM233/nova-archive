import { useRef, useState, type RefObject } from 'react'

/**
 * 容器按住拖动平移（模仿游戏内/线路图的"抓手"手感）。
 *
 * - `axis`：`'x'` 只横向（线路图、海报卡）、`'y'` 只纵向、`'both'` 双向（聊天记录）
 * - 拖动超过 5px 才算是"拖动"，避免轻微抖动吞掉点击
 * - 拖动结束后短暂吞掉一次 click，防止松手误触内部按钮
 *
 * ref 由调用方 useRef 创建并自行挂到容器上（避免 react-compiler 的 render 期 ref 访问限制）。
 */
export function useDragScroll(
  scrollRef: RefObject<HTMLDivElement | null>,
  axis: 'x' | 'y' | 'both' = 'x',
) {
  // movedAt：最近一次"确实拖动过"的时间戳，用于吞掉紧随其后的点击
  const stateRef = useRef<{ startX: number; startY: number; left: number; top: number; moved: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    const el = scrollRef.current
    if (el === null) return
    const start = {
      startX: e.clientX,
      startY: e.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
      moved: false,
    }
    stateRef.current = start
    setDragging(true)

    const move = (ev: PointerEvent): void => {
      const dx = ev.clientX - start.startX
      const dy = ev.clientY - start.startY
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) start.moved = true
      if (axis === 'x' || axis === 'both') el.scrollLeft = start.left - dx
      if (axis === 'y' || axis === 'both') el.scrollTop = start.top - dy
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      stateRef.current = start.moved ? { ...start, moved: true } : null
      setDragging(false)
      if (start.moved) window.setTimeout(() => (stateRef.current = null), 50)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const onClickCapture = (e: React.MouseEvent): void => {
    if (stateRef.current?.moved === true) {
      e.stopPropagation()
      e.preventDefault()
    }
  }

  return { dragging, onPointerDown, onClickCapture }
}
