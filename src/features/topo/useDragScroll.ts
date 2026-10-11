import { useRef, useState, type RefObject } from 'react'

/**
 * 横向容器按住拖动平移（拖动后短暂吞掉 click，防止松手误触内部按钮）。
 * ref 由调用方 useRef 创建并自行挂到容器上（避免 react-compiler 的 render 期 ref 访问限制）。
 */
export function useDragScroll(scrollRef: RefObject<HTMLDivElement | null>) {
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

  return { dragging, onPointerDown, onClickCapture }
}
