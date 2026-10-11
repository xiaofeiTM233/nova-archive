import { useRef, useState } from 'react'

/** 横向容器按住拖动平移（拖动后短暂吞掉 click，防止松手误触内部按钮）。 */
export function useDragScroll() {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const stateRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    const el = scrollRef.current
    if (el === null) return
    const start = { startX: e.clientX, scrollLeft: el.scrollLeft, moved: false }
    stateRef.current = start
    setDragging(true)
    const move = (ev: PointerEvent): void => {
      const dx = ev.clientX - start.startX
      if (Math.abs(dx) > 5) start.moved = true
      el.scrollLeft = start.scrollLeft - dx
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

  return { scrollRef, dragging, onPointerDown, onClickCapture }
}
