/**
 * 台词变体取词自检：`pickVariant` 必须与游戏 `ProcAvgTextContentFallback` 逐组合一致。
 *
 * 背景：同一句话在数据里存四个槽位（中文女 / 中文男 / 日文女 / 日文男），
 * 游戏按「文本语言 + 语音语言 + 性别」拼候选表后从末位往前取第一个非空
 * （`utils.lua: ProcAvgTextContentFallback`，CN 客户端默认中文文本 + 日配）。
 * 查看器的回退实现在 `src/core/parse/text-rules.ts`；一旦与游戏不一致，
 * 男主台词与日配版字幕就会错位，且错得很隐蔽（只有个别句子不同）。
 *
 * 用法：npm run verify:variants
 */
import { pickVariant, type TextPrefs } from '../src/core/parse/text-rules'

/** 游戏逻辑逐行移植：拼候选表 → 从末位往前取第一个非空。 */
function gameFallback(
  textLang: 'cn' | 'jp',
  voiceLang: 'cn' | 'jp',
  male: boolean,
  cnF: string,
  cnM: string,
  jpF: string,
  jpM: string,
): string {
  const list: string[] = []
  if (textLang === 'cn') {
    list.push(cnF)
    if (male) list.push(cnM)
    if (voiceLang === 'jp') {
      list.push(jpF)
      if (male) list.push(jpM)
    }
  } else {
    list.push(jpF)
    // MULTI_LANGUAGE_GENDER_TEXT_COMPATIBLE：日文缺该性别版时回落中文同性别版
    if (jpF === '') list.push(cnF)
    if (male) {
      list.push(jpM)
      if (jpM === '') list.push(cnM)
    }
    if (voiceLang === 'cn') {
      list.push(cnF)
      if (male) list.push(cnM)
    }
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i] !== '') return list[i]
  return ''
}

// 覆盖每个槽位「有/无」的全部组合
const SLOT_CASES: string[][] = [
  ['A', '', '', ''],
  ['A', 'B', '', ''],
  ['A', '', 'C', ''],
  ['A', 'B', 'C', 'D'],
  ['A', '', 'C', 'D'],
  ['A', 'B', '', 'D'],
  ['', 'B', '', 'D'],
  ['A', 'B', 'C', ''],
  ['', '', 'C', 'D'],
  ['', '', '', ''],
]

const PREFS: TextPrefs[] = []
for (const textLang of ['cn', 'jp'] as const) {
  for (const voiceLang of ['cn', 'jp'] as const) {
    for (const male of [false, true]) PREFS.push({ textLang, voiceLang, male })
  }
}

const bad: string[] = []
for (const c of SLOT_CASES) {
  for (const p of PREFS) {
    const got = pickVariant(c, p)
    const want = gameFallback(p.textLang, p.voiceLang, p.male, c[0], c[1], c[2], c[3])
    if (got !== want) {
      bad.push(`${JSON.stringify(c)} ${JSON.stringify(p)}: ${got} ≠ ${want}`)
    }
  }
}
if (bad.length > 0) {
  console.error(`✗ 与游戏回退表不一致 ${bad.length} 组：`)
  for (const b of bad.slice(0, 10)) console.error('  ' + b)
  process.exit(1)
}
console.log(`✓ 台词变体取词与游戏一致（${SLOT_CASES.length} 种槽位组合 × ${PREFS.length} 种偏好）`)
