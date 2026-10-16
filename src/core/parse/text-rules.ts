/**
 * 文本规则 —— 对齐 reference/upstream-archive/text_rules.py 的职责子集。
 *
 * - decodeBytes：词法层把 \ddd 还原成了单字节字符，这里做 latin-1 → UTF-8 重解码。
 *   这是中文正确显示的关键（旧方案翻车点之一）。
 * - 引擎标记：==RT==（换行）/ ==W==（停顿）/ ==PLAYER_NAME==（主角名占位）。
 *   ⚠️ NONLOG_PREFIX 为推测值（参考实现的 text_rules.py 未随包提供），Phase 1 对拍确认。
 */

const utf8Decoder = new TextDecoder('utf-8')

/** 把词法层产出的「单字节字符序列」按 UTF-8 重解码；已有真 Unicode 字符的位置直通。 */
export function decodeBytes(s: string): string {
  let out = ''
  let bytes: number[] = []
  const flush = (): void => {
    if (bytes.length === 0) return
    out += utf8Decoder.decode(Uint8Array.from(bytes))
    bytes = []
  }
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0
    if (code <= 0xff) {
      bytes.push(code)
    } else {
      flush()
      out += ch
    }
  }
  flush()
  return out
}

export const MARKER_LINE_BREAK = '==RT=='
export const MARKER_PAUSE = '==W=='
export const MARKER_PLAYER_NAME = '==PLAYER_NAME=='

/**
 * 非入日志帧前缀（动画帧折叠用）。实测值：stm08_18_b 里 57 帧淡入序列全部以
 * `_NOT_IN_LOG_` 开头（下划线包夹，没有 `==`），此前猜测的 `==NOT_IN_LOG==` 认不出。
 */
export const NONLOG_PREFIX = '_NOT_IN_LOG_'

/** 去掉引擎标记，得到纯文本（==RT==→换行，==W==→删除，占位符保留语义）。 */
export function plainText(s: string): string {
  return s
    .replaceAll(MARKER_LINE_BREAK, '\n')
    .replaceAll(MARKER_PAUSE, '')
    .trim()
}

/** 资源名判定（推测规则，Phase 1 对拍）：裸资源键 → 立绘/贴纸占位而非台词。 */
export function isResourceName(s: string): boolean {
  if (s.length < 3) return false
  return /^[A-Za-z][A-Za-z0-9_]*(\/[A-Za-z0-9_]+)*$/.test(s)
}

/** 签名：用于动画帧比较的归一化文本。 */
export function textSignature(s: string): string {
  return plainText(s).replace(/\s+/g, '')
}

/** 相邻帧签名比较（逐元素）。 */
export function relatedSignatures(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  return a.every((x, i) => x === b[i])
}
