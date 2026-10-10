import { memo, useMemo, useState } from 'react'

import { useReaderStore } from '@/core/store/readerStore'
import { parseMarkup, splitVariants, type MarkupPlaceholders, type RtkNode } from '@/core/parse/markup'

function sizePx(v: number): string {
  return Math.max(12, Math.min(30, Math.round(v / 2))) + 'px'
}

// __MT_B__
function NodeView(props: {
  n: RtkNode
  ph: MarkupPlaceholders
  honorSize: boolean
  stripBreaks: boolean
}) {
  const n = props.n
  const inner = <NodeList nodes={n.t === 'text' || n.t === 'br' || n.t === 'ph' ? [] : n.children} ph={props.ph} honorSize={props.honorSize} stripBreaks={props.stripBreaks} />
  if (n.t === 'text') return <>{n.v}</>
  if (n.t === 'br') return props.stripBreaks ? null : <br />
  if (n.t === 'ph') return <>{props.ph[n.key] ?? '==' + n.key + '=='}</>
  if (n.t === 'ruby')
    return (
      <span className="ss-ruby">
        {inner}
        <span className="ss-ruby-note" aria-hidden>
          {n.note}
        </span>
      </span>
    )
  if (n.t === 'size')
    return props.honorSize ? <span style={{ fontSize: sizePx(n.v) }}>{inner}</span> : <>{inner}</>
  if (n.t === 'color') return <span style={{ color: n.v }}>{inner}</span>
  if (n.t === 'align')
    return <span style={{ display: 'block', textAlign: n.v as 'left' | 'right' | 'center' }}>{inner}</span>
  return null
}

function NodeList(props: {
  nodes: RtkNode[]
  ph: MarkupPlaceholders
  honorSize: boolean
  stripBreaks: boolean
}) {
  return (
    <>
      {props.nodes.map((n, i) => (
        <NodeView key={i} n={n} ph={props.ph} honorSize={props.honorSize} stripBreaks={props.stripBreaks} />
      ))}
    </>
  )
}

// __MT_C__
/** 富文本渲染：魔术字 + Unity 标记 + Ruby 注音 + 占位符；多变体提供切换。 */
export const MarkupText = memo(function MarkupText(props: {
  raw: string
  playerName: string
  className?: string
}) {
  const ph: MarkupPlaceholders = useMemo(
    () => ({ PLAYER_NAME: props.playerName }),
    [props.playerName],
  )
  const honorSize = useReaderStore((s) => s.honorSize)
  const stripBreaks = useReaderStore((s) => s.stripBreaks)
  const variants = useMemo(() => splitVariants(props.raw), [props.raw])
  const [vi, setVi] = useState(0)
  const idx = Math.min(vi, variants.length - 1)
  const nodes = useMemo(() => parseMarkup(variants[idx] ?? ''), [variants, idx])
  return (
    <span className={props.className}>
      {variants.length > 1 && (
        <span className="mb-1 flex flex-wrap gap-1">
          {variants.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setVi(i)}
              className={
                'rounded-pill px-2 py-0.5 text-10px font-bold transition-colors ' +
                (i === idx ? 'bg-ss-cyan text-white' : 'bg-ss-tint text-ss-ink-soft hover:bg-ss-tint-deep')
              }
            >
              变体 {i + 1}
            </button>
          ))}
        </span>
      )}
      <NodeList nodes={nodes} ph={ph} honorSize={honorSize} stripBreaks={stripBreaks} />
    </span>
  )
})
