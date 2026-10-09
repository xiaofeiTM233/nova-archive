import { useEffect, useRef, useState } from 'react'

/** 打字机：返回已显示文本与是否打完；skip() 直接补完。 */
export function useTypewriter(text: string, speed: number): {
  shown: string
  done: boolean
  skip: () => void
} {
  const [count, setCount] = useState(text.length)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    setCount(0)
  }, [text])

  useEffect(() => {
    if (count >= text.length) return
    const step = Math.max(1, Math.round(speed * 1.6))
    timer.current = window.setTimeout(() => {
      setCount((c) => Math.min(text.length, c + step))
    }, 24)
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [count, text, speed])

  const done = count >= text.length
  return { shown: text.slice(0, count), done, skip: () => setCount(text.length) }
}
