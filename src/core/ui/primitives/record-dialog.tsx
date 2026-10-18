import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'
import { PinIcon } from '@/core/ui/primitives/pin-icon'

export interface RecordEntry {
  speaker: string
  tag?: string
  text: string
}

/** 对话记录弹窗：青色标题栏 + 白底条目列表（对应游戏「记录」面板）。 */
export function RecordDialog(props: {
  title?: string
  entries: RecordEntry[]
  footer?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-game bg-white shadow-pop animate-rise-in',
        props.className,
      )}
    >
      <div className="flex items-center justify-between bg-gradient-to-r from-ss-cyan to-ss-cyan-deep px-4 py-2.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          <PinIcon className="size-4" />
          {props.title ?? '记录'}
        </span>
        <span className="grid size-6 place-items-center rounded-pill bg-white/25 text-white" aria-hidden>
          ✕
        </span>
      </div>
      <ul className="max-h-96 divide-y divide-ss-row-line overflow-auto px-4 py-2">
        {props.entries.map((e, i) => (
          <li key={i} className="py-2.5">
            <p className="text-sm font-bold text-ss-primary">
              {e.speaker}
              {e.tag !== undefined && (
                <span className="ml-1.5 align-middle text-10px font-medium text-white">
                  <span className="rounded-pill bg-ss-ink-faint px-1.5 py-0.5">{e.tag}</span>
                </span>
              )}
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-ss-ink">{e.text}</p>
          </li>
        ))}
      </ul>
      <div className="border-t border-ss-row-line px-4 py-2 text-center text-xs text-ss-ink-faint">
        {props.footer ?? 'Esc 返回'}
      </div>
    </div>
  )
}
