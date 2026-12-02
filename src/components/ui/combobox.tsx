// src/components/ui/combobox.tsx
import { Check, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '@/lib/cn'

export interface ComboOption {
  value: string
  label: string
}

export interface ComboboxProps {
  values: readonly string[]
  onChange: (next: string[]) => void
  options: readonly ComboOption[]
  /** 未选任何项时的触发器文字 */
  placeholder: string
  /** 下拉里搜索无结果时的提示 */
  emptyText?: string
  className?: string
}

/**
 * 可输入过滤的多选下拉：触发器显示已选摘要，展开后是「搜索框 + 候选列表」。
 *
 * 不用 Radix Select 是因为它纯单选、且不能输入过滤；筛选场景动辄几十上百个候选项，
 * 让人在下拉里滚着找是用不了的。
 *
 * 下拉用 portal 挂到 body 上：外层面板是半透明底 + 淡入动画，会形成自己的层叠上下文
 * 并裁切内容，就地绝对定位的下拉会被结果卡片盖住。
 */
export function Combobox(props: ComboboxProps): React.ReactElement {
  // 同一个页面可能有多个筛选下拉，id 前缀用 useId 保证唯一
  const baseId = useId()
  const listId = baseId + '-list'
  const optionId = (value: string): string => baseId + '-opt-' + value
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [anchor, setAnchor] = useState<{ left: number; top: number; width: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const selected = useMemo(() => new Set(props.values), [props.values])
  const picked = useMemo(
    () => props.options.filter((o) => selected.has(o.value)),
    [props.options, selected],
  )
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q === '') return props.options
    return props.options.filter((o) => o.label.toLowerCase().includes(q))
  }, [props.options, query])

  const close = (): void => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }

  const openList = (): void => {
    const r = triggerRef.current?.getBoundingClientRect()
    if (r === undefined) return
    // 面板往下会顶出视口时改朝上开
    const below = r.bottom + 4
    const fitsBelow = below + 320 <= window.innerHeight
    setAnchor({
      left: r.left,
      top: fitsBelow ? below : Math.max(8, r.top - 324),
      width: Math.max(256, r.width),
    })
    setOpen(true)
    setQuery('')
    setActive(0)
  }

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onDown = (e: MouseEvent): void => {
      const t = e.target as Node
      if (triggerRef.current?.contains(t) === true || popRef.current?.contains(t) === true) return
      close()
    }
    // 滚动时触发器的位置会变，收起比跟着飘更稳
    const onScroll = (): void => close()
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  // 键盘移动高亮后保证那一行在可视区内
  useEffect(() => {
    if (!open) return
    const row = listRef.current?.children[active]
    if (row instanceof HTMLElement) row.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const toggle = (value: string): void => {
    const next = props.values.includes(value)
      ? props.values.filter((v) => v !== value)
      : [...props.values, value]
    props.onChange(next)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (shown.length === 0) return
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + shown.length) % shown.length)
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const hit = shown[active]
      if (hit !== undefined) toggle(hit.value)
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    // 搜索词已清空时退格删掉最后一个已选项，符合标签输入的直觉
    if (e.key === 'Backspace' && query === '' && props.values.length > 0) {
      props.onChange(props.values.slice(0, -1))
    }
  }

  const summary =
    picked.length === 0
      ? props.placeholder
      : picked.length === 1
        ? picked[0].label
        : picked[0].label + ' 等 ' + picked.length + ' 项'

  return (
    <div className={cn('relative', props.className)}>
      {/* 触发器与「清除已选」是并列的两个按钮：嵌套 button 在 HTML 里非法，读屏会把它们读成一个 */}
      <div
        className={cn(
          'flex h-8 max-w-56 items-center gap-1 rounded-pill border border-ss-card-border bg-white pl-3',
          picked.length === 0 ? 'text-ss-ink-soft' : 'font-semibold text-ss-primary',
          picked.length > 0 ? 'pr-1' : 'pr-3',
        )}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={() => (open ? close() : openList())}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="min-w-0 flex-1 truncate py-1 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {summary}
        </button>
        {picked.length > 0 && (
          <button
            type="button"
            aria-label="清除已选"
            onClick={() => props.onChange([])}
            className="shrink-0 rounded-pill p-0.5 text-ss-ink-faint hover:bg-ss-tint-deep hover:text-ss-ink-strong"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {open &&
        anchor !== null &&
        createPortal(
          <div
            ref={popRef}
            style={{ left: anchor.left, top: anchor.top, width: anchor.width }}
            className="fixed z-50 rounded-game border border-ss-card-border bg-white shadow-pop"
          >
            <div className="flex items-center gap-1 border-b border-ss-row-line px-2 py-1.5">
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(0)
                }}
                onKeyDown={onKeyDown}
                role="combobox"
                aria-expanded
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={shown[active] !== undefined ? optionId(shown[active].value) : undefined}
                placeholder="输入以过滤"
                className="min-w-0 flex-1 bg-transparent px-1 text-xs text-ss-ink outline-none placeholder:text-ss-ink-faint"
              />
              <Search className="size-3.5 shrink-0 text-ss-ink-faint" />
            </div>
            <ul
              id={listId}
              ref={listRef}
              role="listbox"
              aria-multiselectable
              className="max-h-64 overflow-auto p-1"
            >
              {shown.map((o, i) => {
                const on = selected.has(o.value)
                return (
                  // 选项本身就是可点的 listbox option：再套一层 button 会让键盘焦点与语义重复
                  <li
                    key={o.value}
                    id={optionId(o.value)}
                    role="option"
                    aria-selected={on}
                    onClick={() => toggle(o.value)}
                    onMouseEnter={() => setActive(i)}
                    className={cn(
                      'flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2 py-1 text-xs',
                      i === active ? 'bg-ss-tint' : '',
                      on ? 'font-semibold text-ss-primary' : 'text-ss-ink',
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {on && <Check className="size-3.5 shrink-0" />}
                  </li>
                )
              })}
              {shown.length === 0 && (
                <li className="px-2 py-3 text-center text-xs text-ss-ink-faint">
                  {props.emptyText ?? '没有匹配项'}
                </li>
              )}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  )
}
