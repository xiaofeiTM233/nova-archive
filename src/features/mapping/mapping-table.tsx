// 映射页的表格外壳：CSS Grid 排版 + 语义化 role（table / row / cell）。
// 不复用设置页的 `DataTable`：那个表最后固定带一列「操作」（行内编辑用），映射页是只读查表，多一列空的「操作」反而噪音；表头轨道由调用方给一行 CSS 轨道串。
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '@/lib/cn'

export function MappingTable(props: {
  label: string
  // 表头文字
  head: string[]
  // 桌面端列宽（CSS Grid 轨道串）
  track: string
  children: ReactNode
}) {
  const style = { '--mt-track': props.track } as CSSProperties
  return (
    <div
      role="table"
      aria-label={props.label}
      className="overflow-x-auto rounded-game border border-ss-card-border bg-white"
      style={style}
    >
      <div className="min-w-[560px]">
        <div
          role="row"
          className="grid items-center gap-2 border-b border-ss-row-line bg-ss-tint/60 px-3 py-1.5 text-10px font-semibold uppercase tracking-wide text-ss-ink-faint"
          style={{ gridTemplateColumns: 'var(--mt-track)' }}
        >
          {props.head.map((h) => (
            <span key={h} role="columnheader">
              {h}
            </span>
          ))}
        </div>
        <div role="rowgroup" className="divide-y divide-ss-row-line">
          {props.children}
        </div>
      </div>
    </div>
  )
}

// 一行。`cells` 依次对应表头各列。
export function MappingRow(props: {
  cells: ReactNode[]
  className?: string
  // 跨整行的详情行（展开的篇目列表）
  span?: boolean
}) {
  // 展开的详情行也要显式给轨道串：`1 / -1` 的 `-1` 指的是显式网格的末列，轨道串缺了的话 `-1` 只算第 1 列，展开的篇目清单会被挤在第一列窄条里。
  const style: CSSProperties = {
    gridTemplateColumns: 'var(--mt-track)',
    ...(props.span === true ? { gridColumn: '1 / -1' } : {}),
  }
  return (
    <div
      role="row"
      className={cn(
        'grid items-center gap-2 px-3 py-2 transition-colors hover:bg-ss-tint/25',
        props.className,
      )}
      style={style}
    >
      {props.cells.map((cell, i) => (
        <div key={i} role="cell" className="min-w-0 text-sm text-ss-ink">
          {cell}
        </div>
      ))}
    </div>
  )
}

// 单元格里的定宽代码文本（id 之类）。
export function Mono(props: { children: ReactNode; className?: string }) {
  return <span className={cn('font-mono text-xs text-ss-ink-soft', props.className)}>{props.children}</span>
}

// 空值占位（避免表格里出现空白格与 `undefined`）。
export function Dash() {
  return <span className="text-xs text-ss-ink-faint">—</span>
}
