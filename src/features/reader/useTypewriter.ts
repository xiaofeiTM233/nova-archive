import { useEffect, useRef, useState } from 'react'

/** 打字机：返回已显示文本与是否打完；skip() 直接补完。 */
export function useTypewriter(
  text: string,
  speed: number,
): { shown: string; done: boolean; skip: () => void } {
  const [state, setState] = useState({ text, count: 0 })
  if (state.text !== text) setState({ text, count: 0 })

  const done = state.count >= text.length

  useEffect(() => {
    if (state.count >= text.length) return
    const step = Math.max(1, Math.round(speed * 1.6))
    const t = window.setTimeout(() => {
      setState((s) => (s.text === text ? { text, count: Math.min(text.length, s.count + step) } : s))
    }, 24)
    return () => window.clearTimeout(t)
  }, [state.count, state.text, text, speed])

  return {
    shown: text.slice(0, state.count),
    done,
    skip: () => setState({ text, count: text.length }),
  }
}
