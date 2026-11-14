import { memo, useMemo, type ReactNode } from 'react'

import { useReaderStore } from '@/core/store/reader-store'
import { parseMarkup, type MarkupPlaceholders, type RtkNode } from '@/core/parse/markup'
import { useMarkupPlaceholders } from '@/core/ui/hooks/use-markup-placeholders'

function sizePx(v: number): string {
  return Math.max(12, Math.min(30, Math.round(v / 2))) + 'px'
}

function NodeView(props: {
  n: RtkNode
  ph: MarkupPlaceholders
  honorSize: boolean
  stripBreaks: boolean
  compact: boolean
  hl: string
}) {
  const n = props.n
  const inner = <NodeList nodes={n.t === 'text' || n.t === 'br' || n.t === 'ph' || n.t === 'sex' ? [] : n.children} ph={props.ph} honorSize={props.honorSize} stripBreaks={props.stripBreaks} compact={props.compact} hl={props.hl} />
  // 命中高亮落在文本节点上，注音/占位符/样式节点照常渲染
  if (n.t === 'text') return <MarkedText text={n.v} hl={props.hl} />
  if (n.t === 'br') return props.stripBreaks || props.compact ? null : <br />
  if (n.t === 'ph') return <MarkedText text={props.ph[n.key] ?? '==' + n.key + '=='} hl={props.hl} />
  if (n.t === 'sex') return <MarkedText text={props.ph['SEX' + String(n.n)] ?? 'TA'} hl={props.hl} />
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
    return props.honorSize && !props.compact ? <span style={{ fontSize: sizePx(n.v) }}>{inner}</span> : <>{inner}</>
  if (n.t === 'color') return <span style={{ color: n.v }}>{inner}</span>
  if (n.t === 'align')
    return props.compact ? (
      <>{inner}</>
    ) : (
      <span style={{ display: 'block', textAlign: n.v as 'left' | 'right' | 'center' }}>{inner}</span>
    )
  return null
}

function NodeList(props: {
  nodes: RtkNode[]
  ph: MarkupPlaceholders
  honorSize: boolean
  stripBreaks: boolean
  compact: boolean
  hl: string
}) {
  return (
    <>
      {props.nodes.map((n, i) => (
        <NodeView
          key={i}
          n={n}
          ph={props.ph}
          honorSize={props.honorSize}
          stripBreaks={props.stripBreaks}
          compact={props.compact}
          hl={props.hl}
        />
      ))}
    </>
  )
}

/** 单个文本节点的命中高亮（`hl` 为已小写的查询词，空串表示不高亮）。 */
function MarkedText(props: { text: string; hl: string }) {
  if (props.hl === '') return <>{props.text}</>
  const lower = props.text.toLowerCase()
  if (!lower.includes(props.hl)) return <>{props.text}</>
  const out: ReactNode[] = []
  let pos = 0
  for (;;) {
    const at = lower.indexOf(props.hl, pos)
    if (at < 0) {
      out.push(props.text.slice(pos))
      break
    }
    if (at > pos) out.push(props.text.slice(pos, at))
    out.push(
      <mark key={at} className="rounded-[3px] bg-ss-cyan/30 px-0.5 text-ss-primary-ink">
        {props.text.slice(at, at + props.hl.length)}
      </mark>,
    )
    pos = at + props.hl.length
  }
  return <>{out}</>
}

/** 富文本渲染：魔术字 + Unity 标记 + Ruby 注音 + 占位符 + 性别代词（==SEXn==）。 */
export const MarkupText = memo(function MarkupText(props: {
  raw: string
  playerName: string
  className?: string
  /** 命中高亮（原文大小写，内部转小写比较） */
  highlight?: string
  /** 覆盖阅读偏好：列表里不宜按 <size=> 放大，也不宜吃掉换行 */
  honorSize?: boolean
  stripBreaks?: boolean
  /**
   * 列表里的紧凑排法：不吃 `<align>` 的块级居中、不放大 `<size=>`、换行合并成一段。
   * 阅读器要原样还原演出排版，搜索结果只要能在一两行里看清这句话。
   */
  compact?: boolean
}) {
  const ph = useMarkupPlaceholders(props.playerName)
  const storeHonorSize = useReaderStore((s) => s.honorSize)
  const storeStripBreaks = useReaderStore((s) => s.stripBreaks)
  const honorSize = props.honorSize ?? storeHonorSize
  const stripBreaks = props.stripBreaks ?? storeStripBreaks
  const nodes = useMemo(() => parseMarkup(props.raw), [props.raw])
  const hl = (props.highlight ?? '').trim().toLowerCase()
  return (
    <span className={props.className}>
      <NodeList
        nodes={nodes}
        ph={ph}
        honorSize={honorSize}
        stripBreaks={stripBreaks}
        compact={props.compact === true}
        hl={hl}
      />
    </span>
  )
})
