/**
 * 魔术字 / 占位符 / Unity 富文本解析 —— 覆盖数据中实测出现的全部标记：
 * - ==RT== 换行  ==W== 打字停顿  ==PLAYER_NAME== 主角名占位
 * - ==SEXn== 文本变体分段（如男/女文案），配合变体切换
 * - 可忽略标记：==A1== ==A2== ==A4== ==B== ==P== ==Off== ==NOT_IN_LOG==（演出/动画用途）
 * - <r=注音>本体</r> Ruby 注音；<size=N>；<color=x>；<align=x>；
 *   <alpha=#x> <margin=x> <b> <i> 为透明包裹（只留内容）；<br> 换行
 *   游戏数据中还存在大量「空体」注音 <r=注音></r>（如 魔<r=mowang></r>王），
 *   语义为标注前后各 1 字构成的词（魔王/宿命/酒店…），解析时归并到相邻文本。
 */
export type RtkNode =
  | { t: 'text'; v: string }
  | { t: 'br' }
  | { t: 'ruby'; note: string; children: RtkNode[] }
  | { t: 'size'; v: number; children: RtkNode[] }
  | { t: 'color'; v: string; children: RtkNode[] }
  | { t: 'align'; v: string; children: RtkNode[] }
  | { t: 'ph'; key: string }

const IGNORABLE = new Set(['A1', 'A2', 'A4', 'B', 'P', 'Off', 'NOT_IN_LOG'])

export interface MarkupPlaceholders {
  PLAYER_NAME?: string
  [key: string]: string | undefined
}

// __MK2__
const TAG = /<(\/?)(r|size|color|align|alpha|margin|b|i)(?:=([^>]*))??>/g
const MARK = /==([A-Za-z_][A-Za-z0-9_]*)==/g
const WRAP = new Set(['alpha', 'margin', 'b', 'i'])

interface Frame {
  kind: 'ruby' | 'size' | 'color' | 'align' | 'wrap'
  note?: string
  v?: string | number
  children: RtkNode[]
}

function splitNext(raw: string, from: number): { at: number; len: number; kind: 'tag' | 'mark'; m: RegExpExecArray } | null {
  TAG.lastIndex = from
  const t = TAG.exec(raw)
  MARK.lastIndex = from
  const k = MARK.exec(raw)
  if (t !== null && (k === null || t.index <= k.index)) {
    return { at: t.index, len: t[0].length, kind: 'tag', m: t }
  }
  if (k !== null) return { at: k.index, len: k[0].length, kind: 'mark', m: k }
  return null
}

// __MK3__
/** 解析为富文本节点树。未知标记按字面保留；占位符可由 placeholders 替换。 */
export function parseMarkup(raw: string): RtkNode[] {
  const root: RtkNode[] = []
  const stack: Frame[] = []
  const top = (): RtkNode[] => (stack.length > 0 ? stack[stack.length - 1].children : root)
  const push = (n: RtkNode): void => {
    top().push(n)
  }
  let i = 0
  while (i < raw.length) {
    const next = splitNext(raw, i)
    if (next === null) {
      const rest = raw.slice(i)
      if (rest !== '') push({ t: 'text', v: rest })
      break
    }
    if (next.at > i) push({ t: 'text', v: raw.slice(i, next.at) })
    i = next.at + next.len
    if (next.kind === 'mark') {
      const key = next.m[1]
      if (key === 'RT') push({ t: 'br' })
      else if (key === 'PLAYER_NAME') push({ t: 'ph', key })
      else if (IGNORABLE.has(key) || key === 'W') {
        /* 忽略 */
      } else push({ t: 'text', v: next.m[0] })
      continue
    }
    const closing = next.m[1] === '/'
    const name = next.m[2]
    const arg = (next.m[3] ?? '').trim()
    if (closing) {
      const f = stack.pop()
      if (f !== undefined) {
        if (f.kind === 'wrap') f.children.forEach((x) => push(x))
        else if (f.kind === 'ruby') push({ t: 'ruby', note: f.note ?? '', children: f.children })
        else if (f.kind === 'size') push({ t: 'size', v: Number(f.v ?? 0), children: f.children })
        else if (f.kind === 'color') push({ t: 'color', v: String(f.v ?? ''), children: f.children })
        else if (f.kind === 'align') push({ t: 'align', v: String(f.v ?? ''), children: f.children })
        else f.children.forEach((x) => push(x))
      }
      continue
    }
    if (name === 'r') {
      stack.push({ kind: 'ruby', note: arg, children: [] })
    } else if (name === 'size') {
      stack.push({ kind: 'size', v: Number(arg) || 0, children: [] })
    } else if (name === 'color') {
      stack.push({ kind: 'color', v: arg, children: [] })
    } else if (name === 'align') {
      stack.push({ kind: 'align', v: arg, children: [] })
    } else if (WRAP.has(name)) {
      stack.push({ kind: 'wrap', children: [] })
    } else if (name === 'br') {
      push({ t: 'br' })
    }
  }
  while (stack.length > 0) {
    const f = stack.pop()
    if (f === undefined) continue
    if (f.kind === 'wrap') top().push(...f.children)
    else if (f.kind === 'ruby') push({ t: 'ruby', note: f.note ?? '', children: f.children })
    else if (f.kind === 'size') push({ t: 'size', v: Number(f.v ?? 0), children: f.children })
    else if (f.kind === 'color') push({ t: 'color', v: String(f.v ?? ''), children: f.children })
    else if (f.kind === 'align') push({ t: 'align', v: String(f.v ?? ''), children: f.children })
    else top().push(...f.children)
  }
  return mergeEmptyRuby(root)
}

const CJK = /[\u4e00-\u9fff]/

/**
 * 归并「空体注音」<r=注音></r>：语义为标注前后各 1 字构成的词。
 * 例：魔<r=mowang></r>王 → <ruby>魔王<rt>mowang</rt></ruby>；
 * 仅一侧有汉字时取该侧；两侧都没有时丢弃（避免注音悬空撑开字距）。
 */
function mergeEmptyRuby(nodes: RtkNode[]): RtkNode[] {
  const out: RtkNode[] = []
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    if (n.t !== 'ruby') {
      if (n.t === 'size' || n.t === 'color' || n.t === 'align')
        out.push({ ...n, children: mergeEmptyRuby(n.children) })
      else out.push(n)
      continue
    }
    if (n.children.length > 0) {
      out.push(n)
      continue
    }
    let base = ''
    const prev = out.length > 0 ? out[out.length - 1] : undefined
    const next = i + 1 < nodes.length ? nodes[i + 1] : undefined
    if (prev !== undefined && prev.t === 'text' && prev.v !== '' && CJK.test(prev.v.slice(-1))) {
      base += prev.v.slice(-1)
      if (prev.v.length > 1) prev.v = prev.v.slice(0, -1)
      else out.pop()
    }
    let rest: string | null = null
    if (next !== undefined && next.t === 'text' && next.v !== '' && CJK.test(next.v.slice(0, 1))) {
      base += next.v.slice(0, 1)
      i++
      rest = next.v.length > 1 ? next.v.slice(1) : null
    }
    if (base !== '') out.push({ t: 'ruby', note: n.note, children: [{ t: 'text', v: base }] })
    if (rest !== null) out.push({ t: 'text', v: rest })
  }
  return out
}
/** 文本变体分段（==SEXn== 分隔）；无变体时返回单段。 */
export function splitVariants(raw: string): string[] {
  if (!raw.includes('==SEX')) return [raw]
  const parts = raw.split(/==SEX\d+==/)
  const segs = parts.filter((s) => s !== '')
  return segs.length > 0 ? segs : [raw]
}

/** 求纯文本（ruby 取本体、占位符替换、变体取第 variant 段）。 */
export function plainOfRaw(raw: string, ph: MarkupPlaceholders = {}, variant = 0): string {
  const segs = splitVariants(raw)
  const seg = segs[Math.min(variant, segs.length - 1)] ?? ''
  const walk = (nodes: RtkNode[]): string =>
    nodes
      .map((n) => {
        if (n.t === 'text') return n.v
        if (n.t === 'br') return '\n'
        if (n.t === 'ruby') return walk(n.children)
        if (n.t === 'ph') return ph[n.key] ?? '==' + n.key + '=='
        return walk(n.children)
      })
      .join('')
  return walk(parseMarkup(seg)).replace(/\n{3,}/g, '\n\n').trim()
}

/** 资源名/空文本判定用的极简剥离。 */
export function bareText(raw: string, ph: MarkupPlaceholders = {}): string {
  return plainOfRaw(raw, ph).replace(/\s+/g, '')
}
