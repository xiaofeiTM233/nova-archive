import { memo, useMemo } from 'react'

import { useReaderStore } from '@/core/store/readerStore'
import { parseMarkup, type MarkupPlaceholders, type RtkNode } from '@/core/parse/markup'
import { useMarkupPlaceholders } from './markup-placeholders'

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
  const inner = <NodeList nodes={n.t === 'text' || n.t === 'br' || n.t === 'ph' || n.t === 'sex' ? [] : n.children} ph={props.ph} honorSize={props.honorSize} stripBreaks={props.stripBreaks} />
  if (n.t === 'text') return <>{n.v}</>
  if (n.t === 'br') return props.stripBreaks ? null : <br />
  if (n.t === 'ph') return <>{props.ph[n.key] ?? '==' + n.key + '=='}</>
  if (n.t === 'sex') return <>{props.ph['SEX' + String(n.n)] ?? 'TA'}</>
  if (n.t === 'ruby')
    return (
      <span className={n.children.length === 0 ? 'ss-ruby ss-ruby-empty' : 'ss-ruby'}>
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
/** 富文本渲染：魔术字 + Unity 标记 + Ruby 注音 + 占位符 + 性别代词（==SEXn==）。 */
export const MarkupText = memo(function MarkupText(props: {
  raw: string
  playerName: string
  className?: string
}) {
  const ph = useMarkupPlaceholders(props.playerName)
  const honorSize = useReaderStore((s) => s.honorSize)
  const stripBreaks = useReaderStore((s) => s.stripBreaks)
  const nodes = useMemo(() => parseMarkup(props.raw), [props.raw])
  return (
    <span className={props.className}>
      <NodeList nodes={nodes} ph={ph} honorSize={honorSize} stripBreaks={stripBreaks} />
    </span>
  )
})
