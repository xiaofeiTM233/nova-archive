/**
 * 设置页的跨面板钩子。
 *
 * 单独成文件的原因：`ui.tsx` 只导出组件，`react-refresh/only-export-components`
 * 要求同一个文件不要混导出 hook（否则改一处会退化成整页刷新）。
 */
import { useCallback, useEffect, useRef, useState } from 'react'

import type { SetNoticeTone } from './ui'

/**
 * 一次性反馈（操作成功/失败）的自动消失。
 *
 * 失败不自动消失——用户需要时间读错误原因，必须手动关。
 */
export function useTransientNotice(ttlMs = 3200) {
  const [notice, setNotice] = useState<{ tone: SetNoticeTone; text: string } | null>(null)
  const timer = useRef<number | null>(null)
  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }, [])
  const dismiss = useCallback(() => {
    clearTimer()
    setNotice(null)
  }, [clearTimer])
  const show = useCallback(
    (tone: SetNoticeTone, text: string) => {
      clearTimer()
      setNotice({ tone, text })
      if (tone === 'success' || tone === 'info') {
        timer.current = window.setTimeout(() => setNotice(null), ttlMs)
      }
    },
    [clearTimer, ttlMs],
  )
  useEffect(() => clearTimer, [clearTimer])
  return { notice, show, dismiss }
}

/**
 * 异步任务的并发闸门。
 *
 * `busyRef` 是同步闸门（连点两次时第二次立刻被挡下），`busy` 只负责渲染 loading；
 * 两者不能合并——state 更新是异步的，拦不住同一帧内的连点。
 */
export function useSingleFlight() {
  const ref = useRef(false)
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | typeof BLOCKED> => {
      if (ref.current) return BLOCKED
      ref.current = true
      setBusy(true)
      try {
        return await fn()
      } finally {
        ref.current = false
        setBusy(false)
      }
    },
    [],
  )
  return { busy, run }
}

/** `useSingleFlight` 在被闸门挡下时返回的哨兵，调用方据此区分「成功」与「没轮到」。 */
export const BLOCKED = Symbol('blocked')
