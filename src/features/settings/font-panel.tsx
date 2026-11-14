/**
 * 设置页 · 字体分区。
 *
 * 全站只有「粗体族」（`font-bold` / `font-semibold` / `b` / `strong`）用 MiSans，
 * 常规正文走系统字体链。字体不随仓库分发，运行时从 jsDelivr 镜像拉取，
 * 所以这里的实质内容只有一件事：**选镜像源**。
 *
 * 镜像清单的唯一事实来源是 `src/core/fonts/mirrors.ts`（vite 的 workbox 规则也引它），
 * 本文件只负责把它渲染成下拉框，不另抄一份域名。
 */
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, CircleDashed, Type } from 'lucide-react'

import {
  DEFAULT_MISANS_MIRROR,
  MISANS_MIRRORS,
  MISANS_PACKAGE_VERSION,
  type MiSansMirror,
} from '@/core/fonts/mirrors'
import { miSansCssUrl } from '@/core/fonts/misans'
import { useFontStore } from '@/core/store/font-store'

import { SetNotice, SetRow, SetSection, SetSelect, SetTag } from './ui'

/** `document.fonts.check` 用的探测串：粗体族都用 MiSans 渲染。 */
const PROBE = '700 16px MiSans'

export function FontPanel() {
  const miSansMirror = useFontStore((s) => s.miSansMirror)
  const setMiSansMirror = useFontStore((s) => s.setMiSansMirror)
  const [loaded, setLoaded] = useState<boolean | null>(null)

  // 切镜像后 `applyMiSansMirror` 会先删后建 link，字体状态要等 CSS 就绪才可信，
  // 所以用轮询（最多约 8s）而不是一次性判断。
  // 首次探测放在宏任务里：切镜像后的首帧保留上一轮结论，避免「检测中」闪一下。
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return
    let cancelled = false
    let tries = 0
    let timer = 0
    const tick = (): void => {
      if (cancelled) return
      tries += 1
      const ok = document.fonts.check(PROBE)
      if (ok || tries >= 16) {
        setLoaded(ok)
        return
      }
      timer = window.setTimeout(tick, 500)
    }
    timer = window.setTimeout(tick, 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [miSansMirror])

  const mirrorOptions = useMemo(
    () =>
      MISANS_MIRRORS.map((m) => ({
        value: m,
        isDefault: m === DEFAULT_MISANS_MIRROR,
      })),
    [],
  )

  return (
    <div className="space-y-4">
      <SetSection
        icon={Type}
        title="粗体字体"
        aside={
          loaded === true ? (
            <SetTag tone="on">已加载</SetTag>
          ) : loaded === false ? (
            <SetTag>系统字体</SetTag>
          ) : (
            <SetTag>检测中…</SetTag>
          )
        }
      >
        <SetRow label="镜像源" hint={`MiSans ${MISANS_PACKAGE_VERSION}`} stacked>
          <SetSelect
            aria-label="MiSans 镜像源"
            wrapperClassName="max-w-72"
            value={miSansMirror}
            onChange={(e) => setMiSansMirror(e.target.value as MiSansMirror)}
          >
            {mirrorOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.value}
                {m.isDefault ? '（默认）' : ''}
              </option>
            ))}
          </SetSelect>
        </SetRow>

        <div className="mt-3 flex items-start gap-2 rounded-game bg-ss-tint/60 px-3 py-2 text-10px leading-relaxed text-ss-ink-soft">
          {loaded === true ? (
            <CheckCircle2 className="mt-px size-3.5 shrink-0 text-emerald-500" aria-hidden />
          ) : (
            <CircleDashed className="mt-px size-3.5 shrink-0 text-ss-ink-faint" aria-hidden />
          )}
          <span className="min-w-0 break-all font-mono">
            {miSansCssUrl(miSansMirror, 'Bold')}
          </span>
        </div>

        {loaded === false && (
          <SetNotice tone="warning" className="mt-2">
            当前镜像未生效，粗体回落为系统字体。
          </SetNotice>
        )}
      </SetSection>
    </div>
  )
}
