/**
 * 打字机富文本 —— MarkupText 的逐字版（播放模式专用）。
 * 将标记树展平为字符 token 流，按可见数渲染；样式/注音随其首字符一并出现。
 * 点击文本立即完成打字（onDone）。性别代词（==SEXn==）按设置的主角性别渲染。
 */
import { useEffect, useMemo, useRef, useState } from 'react'

import { useReaderStore } from '@/core/store/reader-store'
import { parseMarkup, type RtkNode } from '@/core/parse/markup'
import { useMarkupPlaceholders } from '@/core/ui/hooks/use-markup-placeholders'

interface Tok {
  ch: string
  size?: number
  color?: string
  align?: string
  /** 该字符归属的注音（同一注音内的字符共享） */
  ruby?: string
}

interface BrTok {
  br: true
}

function flatten(nodes: RtkNode[], style: Omit<Tok, 'ch'>, ph: Record<string, string | undefined>, out: Array<Tok | BrTok>): void {
  for (const n of nodes) {
    if (n.t === 'text') {
      for (const ch of n.v) out.push({ ...style, ch })
    } else if (n.t === 'br') {
      out.push({ br: true })
    } else if (n.t === 'ph') {
      const v = ph[n.key] ?? '==' + n.key + '=='
      for (const ch of v) out.push({ ...style, ch })
    } else if (n.t === 'ruby' && n.children.length === 0) {
      // 空体注音（位置型）：无本体字符，注入一个携带注音的占位 token，避免注音丢失
      out.push({ ...style, ch: '', ruby: n.note })
    } else if (n.t === 'sex') {
      // 性别代词占位（他/她、哥哥/姐姐……）：整词一个 token，缺失回退「TA」
      const v = ph['SEX' + String(n.n)] ?? 'TA'
      if (v !== '') out.push({ ...style, ch: v })
    } else {
      const next = {
        size: n.t === 'size' ? n.v : style.size,
        color: n.t === 'color' ? n.v : style.color,
        align: n.t === 'align' ? n.v : style.align,
        ruby: n.t === 'ruby' ? n.note : style.ruby,
      }
      flatten(n.children, next, ph, out)
    }
  }
}

/** 展平为 token 流（占位符/性别代词按 ph 展开）。 */
function tokenize(raw: string, ph: Record<string, string | undefined>, stripBreaks: boolean): Array<Tok | BrTok> {
  const toks: Array<Tok | BrTok> = []
  flatten(parseMarkup(raw), {}, ph, toks)
  const filtered = toks.filter((t) => ('br' in t ? true : t.ch !== '' || (t.ruby !== undefined && t.ruby !== '')))
  return stripBreaks ? filtered.filter((t) => !('br' in t)) : filtered
}

function sizePx(v: number): string {
  return Math.max(12, Math.min(30, Math.round(v / 2))) + 'px'
}

/** 系统是否要求减弱动效；SSR / 旧浏览器无 matchMedia 时视为否。 */
function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 相邻同款 token 合并为 span；ruby 组外包注音结构。 */
function renderToks(toks: Array<Tok | BrTok>, honorSize: boolean) {
  const out: React.ReactNode[] = []
  let cur: Tok | null = null
  let buf: string[] = []
  const flush = (): void => {
    if (cur === null || buf.length === 0) {
      buf = []
      return
    }
    const text = buf.join('')
    if (cur.ruby !== undefined && cur.ruby !== '') {
      out.push(
        <span key={out.length} className={text === '' ? 'ss-ruby ss-ruby-empty' : 'ss-ruby'}>
          {text}
          <span className="ss-ruby-note" aria-hidden>
            {cur.ruby}
          </span>
        </span>,
      )
    } else {
      out.push(
        <span
          key={out.length}
          style={{
            ...(honorSize && cur.size !== undefined ? { fontSize: sizePx(cur.size) } : {}),
            ...(cur.color !== undefined ? { color: cur.color } : {}),
            ...(cur.align !== undefined ? { display: 'block', textAlign: cur.align as 'left' | 'right' | 'center' } : {}),
          }}
        >
          {text}
        </span>,
      )
    }
    buf = []
  }
  for (const t of toks) {
    if ('br' in t) {
      flush()
      out.push(<br key={out.length} />)
      continue
    }
    if (
      cur === null ||
      cur.size !== t.size ||
      cur.color !== t.color ||
      cur.align !== t.align ||
      cur.ruby !== t.ruby
    ) {
      flush()
      cur = t
    }
    buf.push(t.ch)
  }
  flush()
  return out
}

export const TypewriterText = (props: {
  raw: string
  playerName: string
  /** 每字毫秒数（打字速度） */
  msPerChar?: number
  onDone?: () => void
}) => {
  const honorSize = useReaderStore((s) => s.honorSize)
  const stripBreaks = useReaderStore((s) => s.stripBreaks)
  const ph = useMarkupPlaceholders(props.playerName)
  const toks = useMemo(
    () => tokenize(props.raw, ph, stripBreaks),
    [props.raw, ph, stripBreaks],
  )
  // 减弱动效偏好下不走逐字计时，初始就给全文长度（在 effect 里改会引发级联渲染）
  const [count, setCount] = useState(() =>
    prefersReducedMotion() ? Number.MAX_SAFE_INTEGER : 0,
  )
  const doneRef = useRef(false)
  const onDoneRef = useRef(props.onDone)
  useEffect(() => {
    onDoneRef.current = props.onDone
  }, [props.onDone])

  // 文本变化 → 渲染期重置进度（React 官方推荐的派生状态调整模式）
  const [seenToks, setSeenToks] = useState(toks)
  if (seenToks !== toks) {
    setSeenToks(toks)
    setCount(prefersReducedMotion() ? Number.MAX_SAFE_INTEGER : 0)
  }
  useEffect(() => {
    doneRef.current = false
  }, [toks])

  useEffect(() => {
    if (count >= toks.length) {
      if (!doneRef.current) {
        doneRef.current = true
        onDoneRef.current?.()
      }
      return
    }
    // 减弱动效偏好下不走逐字计时，初始状态已是全文长度（见 useState 初始化）
    const t = window.setTimeout(() => setCount((c) => Math.min(c + 1, toks.length)), props.msPerChar ?? 24)
    return () => window.clearTimeout(t)
  }, [count, toks, props.msPerChar])

  const skip = (): void => setCount(toks.length)
  const fullyTyped = count >= toks.length

  return (
    // 点击 / 回车 / 空格均立即完成打字；已出全文时不再冒充可交互控件
    <span
      onClick={skip}
      role={fullyTyped ? undefined : 'button'}
      tabIndex={fullyTyped ? undefined : 0}
      aria-label={fullyTyped ? undefined : '显示全部文字'}
      onKeyDown={
        fullyTyped
          ? undefined
          : (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                skip()
              }
            }
      }
      className={fullyTyped ? undefined : 'cursor-pointer'}
    >
      {renderToks(toks.slice(0, count), honorSize)}
    </span>
  )
}
