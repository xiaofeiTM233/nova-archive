/**
 * 设置页 · 数据源表格。
 *
 * 内置源与远程源是同一张表：内置源只是「URL 不可改、不可删」的行。
 * 表格用 CSS Grid 排（`gridTemplateColumns` 由父级传入），桌面端一行三项，
 * 窄屏退化成卡片式两行——不横向滚动，因为地址是最长的字段，横滑会把它一直切掉。
 *
 * 编辑是**行内**的：点铅笔进入该行编辑态，回车保存、Esc 取消。
 * 保存只改 store，不自动重连；地址变了会提示需要重新连接（见 store 的 `updateRemoteUrl`）。
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'

import { cn } from '@/lib/cn'

import { SetButton, SetIconButton, SetInput, SetTag } from './ui'

export type ColumnAlign = 'left' | 'right'

export interface SourceColumn {
  key: string
  label: string
  align?: ColumnAlign
  /** 窄屏时占满整行（卡片式布局下用来放地址） */
  wide?: boolean
}

interface DataTableProps {
  columns: readonly SourceColumn[]
  /** 桌面端列宽（CSS Grid 轨道），最后一项留给操作列 */
  trackTemplate: string
  /** 行数上限外的容器标识 */
  label: string
  children: ReactNode
}

export function DataTable(props: DataTableProps) {
  const template = { '--dt-track': props.trackTemplate } as CSSProperties
  return (
    <div
      role="table"
      aria-label={props.label}
      className="overflow-hidden rounded-game border border-ss-card-border bg-white"
      style={template}
    >
      <div
        role="row"
        className="hidden items-center gap-2 border-b border-ss-row-line bg-ss-tint/60 px-3 py-1.5 text-10px font-semibold uppercase tracking-wide text-ss-ink-faint md:grid md:[grid-template-columns:var(--dt-track)]"
      >
        {props.columns.map((c) => (
          <span key={c.key} role="columnheader" className={cn(c.align === 'right' && 'text-right')}>
            {c.label}
          </span>
        ))}
        <span role="columnheader" className="text-right">
          操作
        </span>
      </div>
      <div role="rowgroup" className="divide-y divide-ss-row-line">
        {props.children}
      </div>
    </div>
  )
}

/**
 * 一行。`editing` 时整行的只读格换成输入框，操作格换成保存/取消。
 *
 * 用渲染函数而不是「列配置 + 数据对象」是为了让每格自定义；
 * 列配置只负责表头与轨道宽度，两者靠 `columns` 的 key 对齐。
 */
export function DataRow(props: {
  columns: readonly SourceColumn[]
  /** 与 `columns` 一一对应的只读单元格 */
  cells: ReactNode[]
  /** 编辑态的输入控件，按 `columns` 顺序给 */
  editor?: ReactNode[]
  editing?: boolean
  actions: ReactNode
  onSave?: () => void
  onCancel?: () => void
  /** 当前行高亮（= 正在使用） */
  current?: boolean
  /** 保存按钮是否可用（例如 URL 为空时） */
  saveDisabled?: boolean
  /** 编辑态有字段校验未通过（仅供行样式，保存仍可点以触发标红） */
  invalid?: boolean
  /** 回车提交：在输入框里回车即保存 */
  formId?: string
}) {
  return (
    <div
      role="row"
      className={cn(
        'group gap-x-2 gap-y-1.5 px-3 py-2.5 transition-colors md:grid md:items-center md:[grid-template-columns:var(--dt-track)]',
        'grid grid-cols-[minmax(0,1fr)_auto]',
        props.current === true ? 'bg-ss-tint/60' : 'hover:bg-ss-tint/25',
      )}
    >
      {/*
       * 单元格数量取 `cells` 与 `editor` 的较大者：新增行没有只读内容（`cells` 为空），
       * 但编辑态的输入框必须照常铺满各列。用 `cells.length` 驱动会让新增行整行空白。
       */}
      {Array.from({ length: Math.max(props.cells.length, props.editor?.length ?? 0) }).map(
        (_, i) => {
          const col = props.columns[i]
          const editor = props.editor?.[i]
          const editable = props.editing === true && editor !== undefined
          return (
            <div
              key={col?.key ?? i}
              role="cell"
              className={cn(
                'min-w-0 text-sm text-ss-ink',
                // 窄屏：只有 wide 列（地址）占满整行，其余并排
                col?.wide === true ? 'col-span-2 md:col-span-1' : undefined,
                col?.align === 'right' && 'md:text-right',
              )}
            >
              {editable ? editor : props.cells[i]}
            </div>
          )
        },
      )}
      <div role="cell" className="col-span-2 flex items-center justify-end gap-1 md:col-span-1">
        {props.editing === true ? (
          <>
            <SetButton
              variant="solid"
              icon={Check}
              onClick={props.onSave}
              disabled={props.saveDisabled === true}
              type={props.formId === undefined ? 'button' : 'submit'}
              form={props.formId}
              className="px-2.5"
            >
              保存
            </SetButton>
            <SetIconButton icon={X} label="取消编辑" onClick={props.onCancel} />
          </>
        ) : (
          props.actions
        )}
      </div>
    </div>
  )
}

/** 行内的「正在使用」标记；不是当前行时留同样高度的占位，避免行高跳动。 */
export function CurrentBadge(props: { current: boolean }) {
  if (!props.current) return <span className="text-10px text-ss-ink-faint">—</span>
  return <SetTag tone="on">使用中</SetTag>
}

/**
 * 行内编辑的一个字段：输入框 + 状态。
 * `mono` 给地址用（等宽更易比对 path）；默认给名称用。
 */
export function EditField(props: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  mono?: boolean
  autoFocus?: boolean
  onSubmit?: () => void
  onCancel?: () => void
  invalid?: boolean
  /** `invalid` 时显示在输入框下方的字段级提示 */
  invalidHint?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (props.autoFocus === true) ref.current?.focus()
  }, [props.autoFocus])
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <SetInput
        ref={ref}
        aria-label={props.label}
        value={props.value}
        placeholder={props.placeholder}
        aria-invalid={props.invalid === true || undefined}
        className={cn(
          'h-8 text-xs',
          props.mono === true && 'font-mono',
          props.invalid === true && 'border-ss-danger',
        )}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            props.onSubmit?.()
          }
          if (e.key === 'Escape') {
            e.preventDefault()
            props.onCancel?.()
          }
        }}
      />
      {props.invalid === true && props.invalidHint !== undefined && (
        <span className="text-10px text-ss-danger">{props.invalidHint}</span>
      )}
    </span>
  )
}

/** 行尾操作组：连接 / 编辑 / 还原 / 删除。顺序固定，读屏与视觉都稳定。 */
export function RowActions(props: {
  children: ReactNode
  editing?: boolean
}) {
  return <div className={cn('flex items-center gap-0.5', props.editing === true && 'gap-1')}>{props.children}</div>
}
