/**
 * 数据包构建脚本雏形（Phase 0）—— 用软件内同一套解析器（lua-lexer/parser/command-ir）
 * 把原始解包 Lua 组装成 docs/data-model.md 定义的数据包。
 *
 * 用法：
 *   npm run build:data -- --lua <剧本目录> --preset <含 AvgCharacter/AvgContacts 的目录> --lang <zh_cn 文本表目录> --out <输出目录>
 */
import { readdirSync, readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { join, basename } from 'node:path'

import { buildCommands } from '../src/core/parse/command-ir'
import { parseLua, LuaTable } from '../src/core/parse/lua-parser'
import { decodeBytes, plainText } from '../src/core/parse/text-rules'
import { extractDocs } from '../src/core/passes/beats'

// __PART2__

function parseArgs(argv) {
  const args = {}
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i] ? argv[i].replace(/^--/, '') : ''
    const value = argv[i + 1]
    if (key !== '' && value !== undefined && !value.startsWith('--')) {
      args[key] = value
      i++
    }
  }
  return args
}

function writeJson(file, data) {
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8')
}

const CATEGORY_BY_PREFIX = [
  [/^stm/i, 'mainline'],
  [/^stsp/i, 'special'],
  [/^pm/i, 'character'],
  [/^cg/i, 'cg'],
  [/^bbm/i, 'bubble'],
  [/^stev/i, 'event'],
  [/^dp/i, 'commission'],
]

function categoryOf(id) {
  for (const [re, cat] of CATEGORY_BY_PREFIX) if (re.test(id)) return cat
  return 'event'
}

function entryOf(cmds) {
  let talk = 0
  let bubble = 0
  let phone = 0
  let contactId
  for (const c of cmds) {
    if (c.cmd === 'SetTalk') talk++
    else if (c.cmd === 'SetBubble') bubble++
    else if (c.cmd === 'SetPhoneMsg' || c.cmd === 'SetPhoneMsgChoiceBegin') phone++
    else if (c.cmd === 'SetPhone' && typeof c.param[2] === 'string') contactId = c.param[2]
  }
  if (phone > 0 && talk === 0 && bubble === 0) return { entry: 'phone', contactId }
  if (phone > 0) return { entry: 'mixed', contactId }
  if (bubble > 0 && talk === 0) return { entry: 'bubble' }
  if (bubble > 0) return { entry: 'mixed' }
  return { entry: 'avg' }
}

function ownerIdOf(id) {
  const m = /^pm(\d{3})/i.exec(id)
  return m ? m[1] : undefined
}

// __PART3__

function parseStoryFile(path, id) {
  const raw = readFileSync(path, 'utf8')
  const root = parseLua(raw, id)
  const cmds = buildCommands(root)
  let title = ''
  let summary = ''
  let episodeId
  const speakerIds = new Set()
  const sceneHeadings = []
  let hasBranch = false

  for (const c of cmds) {
    if (c.cmd === 'SetIntro') {
      episodeId = typeof c.param[0] === 'string' ? c.param[0] : undefined
      title = plainText(decodeBytes(c.param.text(2)))
      summary = plainText(decodeBytes(c.param.text(3)))
    } else if (c.cmd === 'SetSceneHeading') {
      sceneHeadings.push({
        time: plainText(decodeBytes(c.param.text(0))),
        month: plainText(decodeBytes(c.param.text(1))),
        date: plainText(decodeBytes(c.param.text(2))),
        place: plainText(decodeBytes(c.param.text(3))),
      })
    } else if (c.cmd === 'SetTalk' || c.cmd === 'SetBubble' || c.cmd === 'SetPhoneMsg') {
      const spk = c.param[1]
      if (typeof spk === 'string' && /^avg\d+_/i.test(spk)) speakerIds.add(spk)
    }
    if (/Choice/.test(c.cmd)) hasBranch = true
  }

  return {
    id,
    title,
    summary,
    episodeId,
    commands: cmds.map((c) => ({ cmd: c.cmd, param: [...c.param].map(deepDecode) })),
    refs: entryOf(cmds),
    speakerIds: [...speakerIds],
    hasBranch,
    sceneHeadings,
  }
}

/** 深度解码：\ddd 转义产生的单字节串 → UTF-8（幂等，对已是真文本的字符串无影响）。 */
function deepDecode(v) {
  if (typeof v === 'string') return decodeBytes(v)
  if (v instanceof LuaTable) return [...v].map(deepDecode)
  return v
}

function loadPresetRecords(file) {
  let text = readFileSync(file, 'utf8')
  // 兼容 `local X = {...}` + `return X` 包装的预设文件
  if (/^\s*local\s+[A-Za-z_]\w*\s*=/m.test(text)) {
    text = text
      .replace(/^\s*local\s+[A-Za-z_]\w*\s*=/, '')
      .replace(/\breturn\s+[A-Za-z_]\w*\s*$/, '')
  }
  const root = parseLua(text, basename(file))
  if (root instanceof LuaTable) return [...root].filter((r) => r instanceof LuaTable)
  return []
}

// __PART4__

function buildSpeakers(presetDir) {
  if (presetDir === undefined) return null
  try {
    const records = loadPresetRecords(join(presetDir, 'AvgCharacter.lua'))
    const names = {}
    for (const r of records) {
      const id = r.get('id')
      const name = r.get('name')
      if (typeof id === 'string' && typeof name === 'string') names[id] = decodeBytes(name)
    }
    return {
      names,
      player: { speakerIds: ['avg3_100'], defaultName: '主角', placeholders: ['==PLAYER_NAME=='] },
    }
  } catch {
    return null
  }
}

/** ==SEXn== 性别代词表（AvgUIText.SEX）：每条 { 女主词[], 男主词[] }，取各数组首个非空值。 */
function buildSexWords(presetDir) {
  if (presetDir === undefined) return null
  try {
    let text = readFileSync(join(presetDir, 'AvgUIText.lua'), 'utf8')
    if (/^\s*local\s+[A-Za-z_]\w*\s*=/m.test(text)) {
      text = text.replace(/^\s*local\s+[A-Za-z_]\w*\s*=/, '').replace(/\breturn\s+[A-Za-z_]\w*\s*$/, '')
    }
    const root = parseLua(text, 'AvgUIText.lua')
    const sex = root instanceof LuaTable ? root.get('SEX') : null
    if (!(sex instanceof LuaTable)) return null
    const words = {}
    for (const key of ['==SEX1==', '==SEX2==', '==SEX3==', '==SEX4==', '==SEX5==', '==SEX6==', '==SEX7==', '==SEX8==', '==SEX9==', '==SEX10==', '==SEX11==', '==SEX12==', '==SEX13==', '==SEX14==', '==SEX15==', '==SEX16==', '==SEX17==', '==SEX18==', '==SEX19==', '==SEX20==', '==SEX21==', '==SEX22==']) {
      const entry = sex.get(key)
      if (!(entry instanceof LuaTable)) continue
      const firstOf = (t) => {
        if (!(t instanceof LuaTable)) return ''
        for (const v of t) if (typeof v === 'string' && v !== '') return decodeBytes(v)
        return ''
      }
      const subs = [...entry].filter((x) => x instanceof LuaTable)
      const n = key.slice(5, -2)
      words[n] = { female: firstOf(subs[0]), male: firstOf(subs[1] !== undefined ? subs[1] : subs[0]) }
    }
    return Object.keys(words).length > 0 ? { words } : null
  } catch {
    return null
  }
}

function buildContacts(presetDir) {
  if (presetDir === undefined) return null
  try {
    const records = loadPresetRecords(join(presetDir, 'AvgContacts.lua'))
    const contacts = []
    for (const r of records) {
      const id = r.get('id')
      if (id === null) continue
      const firstOf = (v) => (v instanceof LuaTable && typeof v[0] === 'string' ? decodeBytes(v[0]) : '')
      const numericId = Number(id)
      contacts.push({
        id: String(id),
        kind: Number.isFinite(numericId) && numericId >= 900 ? 'group' : 'character',
        name: firstOf(r.get('name')),
        signature: firstOf(r.get('signature')),
        landmark: firstOf(r.get('landmark')),
        speakerIds: Number.isFinite(numericId) && numericId < 900 ? ['avg1_' + numericId] : [],
      })
    }
    return contacts
  } catch {
    return null
  }
}

function buildCollections(refs) {
  const kindOf = (cat) => (cat === 'special' ? 'mainline' : cat === 'bubble' ? 'battle-bubble' : cat)
  const byKind = new Map()
  for (const ref of refs) {
    const k = kindOf(ref.category)
    const list = byKind.get(k) ?? []
    list.push(ref)
    byKind.set(k, list)
  }
  const collections = []
  let order = 0
  for (const [kind, list] of byKind) {
    const groups = new Map()
    for (const ref of list) {
      const gid =
        kind === 'mainline'
          ? (/^stm(\d{2})/i.exec(ref.id) ? /^stm(\d{2})/i.exec(ref.id)[1] : ref.category === 'special' ? 'sp' : '00')
          : kind === 'character'
            ? (ref.ownerId ?? 'other')
            : 'all'
      const g = groups.get(gid) ?? { id: gid, title: gid === 'all' ? '全部' : gid, order: 0, stories: [] }
      g.stories.push(ref)
      groups.set(gid, g)
    }
    collections.push({
      id: kind,
      kind,
      title: kind,
      order: order++,
      grouping: kind === 'mainline' ? 'chapter' : 'flat',
      groups: [...groups.values()].map((g, i) => ({ ...g, order: i })),
      storyCount: list.length,
    })
  }
  return collections
}

// __PART5__

/**
 * 解码游戏 Chat 表（心链会话目录，protobuf）。
 * 自动在 unpacked/data 的 hash bin 中定位（含 ≥3 个 PM 剧本名者），提取：
 *   field2=AddressBookId（联系人）、field3=AVGId（如 PM10301）、
 *   field4=AVGGroupId（分段序号）、field9/10=解锁条件与参数。
 * 这是 pm 剧本 → 联系人 的权威映射（文件名猜测仅作回退）。
 */
function decodeChatTable(dataDir) {
  const result = new Map()
  if (dataDir === undefined) return result
  let binName = null
  for (const f of readdirSync(dataDir)) {
    if (!/\.(bin|bytes)$/.test(f)) continue
    const t = readFileSync(join(dataDir, f)).toString('latin1')
    const uniq = new Set([...t.matchAll(/PM\d{5}/g)].map((m) => m[0]))
    if (uniq.size >= 3) {
      binName = f
      break
    }
  }
  if (binName === null) {
    diagnostics0.push({ level: 'warn', code: 'CHAT_TABLE_NOT_FOUND', message: '未在 --data 目录找到 Chat 表 bin（含 PM 剧本名），pm 联系人映射回退为文件名猜测' })
    return result
  }
  const buf = readFileSync(join(dataDir, binName))
  function varintAt(p) {
    let v = 0
    let shift = 0
    for (;;) {
      const b = buf[p++]
      v += (b & 0x7f) * Math.pow(2, shift)
      if ((b & 0x80) === 0) break
      shift += 7
      if (shift > 42) throw new Error('varint too long')
    }
    return [v, p]
  }
  function decodeRow(from) {
    const fields = []
    let p = from
    for (;;) {
      if (p >= buf.length) return { fields, next: buf.length }
      const b0 = buf[p]
      if (b0 === 0) return { fields, next: p }
      const w = b0 & 7
      const save = p
      try {
        const [tag, p1] = varintAt(p)
        const f = tag >> 3
        p = p1
        if (w === 0) { const [v, p2] = varintAt(p); fields.push({ f, v }); p = p2 }
        else if (w === 2) { const [len, p2] = varintAt(p); if (p2 + len > buf.length) throw new Error('oob'); fields.push({ f, v: buf.slice(p2, p2 + len).toString('utf8') }); p = p2 + len }
        else if (w === 5) { fields.push({ f, v: 0 }); p += 4 }
        else if (w === 1) { fields.push({ f, v: 0 }); p += 8 }
        else throw new Error('wire' + w)
      } catch {
        return { fields, next: save }
      }
    }
  }
  const seen = new Set()
  let p = buf.indexOf(Buffer.from([0x08]))
  while (p >= 0 && p < buf.length) {
    const r = decodeRow(p)
    const rec = {}
    for (const f of r.fields) rec[f.f] = f.v
    const avg = typeof rec[3] === 'string' ? rec[3] : ''
    if (avg.startsWith('PM') && seen.has(avg) === false) {
      seen.add(avg)
      result.set(avg.toLowerCase(), {
        contactId: String(rec[2] ?? ''),
        groupSeq: typeof rec[4] === 'string' ? rec[4] : undefined,
        unlockCond: rec[9],
        unlockParam: typeof rec[10] === 'string' ? rec[10] : undefined,
      })
    }
    p = r.next
    if (p < buf.length && buf[p] !== 0x08) {
      const next = buf.indexOf(Buffer.from([0x08]), p + 1)
      if (next < 0) break
      p = next
    }
  }
  console.log('Chat 表：' + binName + '，' + result.size + ' 个会话')
  return result
}

const diagnostics0 = []

/**
 * 解码 Story 配置表（unpacked/data 中含 'BAm01_05' 的 protobuf bin）。
 * 行结构（由 table.pb schema + 实测对齐）：f1=Id, f2=StoryId(脚本名), f4=Chapter,
 * f5=Index(语言键), f6=Title(语言键), f10=IsBranch, f11=IsBattle, f15=ParentStoryId(repeated)。
 * 返回按表行序的行数组（表行序即游戏 CFG_ChapterStoryNumIds 的插入序）。
 */
function decodeStoryTable(dataDir) {
  if (dataDir === undefined) return null
  let binName = null
  for (const f of readdirSync(dataDir)) {
    if (!/\.(bin|bytes)$/.test(f)) continue
    const t = readFileSync(join(dataDir, f)).toString('latin1')
    if (t.includes('BAm01_05')) {
      binName = f
      break
    }
  }
  if (binName === null) return null
  const buf = readFileSync(join(dataDir, binName))
  const varintAt = (p) => {
    let v = 0
    let shift = 0
    for (;;) {
      const b = buf[p++]
      v += (b & 0x7f) * Math.pow(2, shift)
      if ((b & 0x80) === 0) break
      shift += 7
      if (shift > 42) throw new Error('varint too long')
    }
    return [v, p]
  }
  // 行起点锚点：08 <id> 12 <len> <脚本名>
  const anchors = []
  for (let p = 20; p < buf.length - 12; p++) {
    if (buf[p] !== 0x08) continue
    try {
      const [id, p1] = varintAt(p + 1)
      if (id < 100 || id > 7000) continue
      if (buf[p1] !== 0x12) continue
      const [len, p2] = varintAt(p1 + 1)
      if (len < 5 || len > 16 || p2 + len > buf.length) continue
      const s = buf.slice(p2, p2 + len).toString('latin1')
      if (!/^[A-Za-z]{2,4}\d/.test(s)) continue
      anchors.push({ p, id })
    } catch {
      /* 越界跳过 */
    }
  }
  if (anchors.length === 0) return null
  const decodeRow = (from, to) => {
    const rec = { parents: [] }
    let p = from
    while (p < to) {
      const [tag, p1] = varintAt(p)
      const f = tag >> 3
      const w = tag & 7
      p = p1
      if (w === 0) {
        const [v, p2] = varintAt(p)
        if (f === 15) rec.parents.push(String(v))
        else if (rec[f] === undefined) rec[f] = v
        p = p2
      } else if (w === 2) {
        const [len, p2] = varintAt(p)
        const s = buf.slice(p2, p2 + len).toString('utf8')
        if (f === 15) rec.parents.push(s)
        else if (rec[f] === undefined) rec[f] = s
        p = p2 + len
      } else if (w === 5) p += 4
      else if (w === 1) p += 8
      else break // 行尾 trailer（未知的 wire 类型）——行数据已取全
    }
    return rec
  }
  const rows = []
  for (let i = 0; i < anchors.length; i++) {
    const from = anchors[i].p
    const to = i + 1 < anchors.length ? anchors[i + 1].p : buf.length
    try {
      const rec = decodeRow(from, to)
      if (rec[1] === undefined) throw new Error('no id')
      rec.row = rows.length
      rows.push(rec)
    } catch {
      /* 伪锚点：该区间并入后一行重试（由下一锚点的区间自然覆盖） */
    }
  }
  return rows
}

/**
 * 主线线路图数据 v3（对齐游戏选章网格 + 参考截图）：
 * - 行来源：Story 配置表（Chapter=权威章节，特别篇=table ch7）
 * - 网格布局落盘：depth=列（时间线横向），lane=行（分叉车道）
 *   · depth = 起点最长路分层
 *   · lane：分叉以父 lane 为中心上下展开（3 分支 → -1/0/+1），汇合回主线
 *   · IsBranch 节点 = 挂父节点正下方（special，黑金菱形牌，如 真·终局）
 * - 追忆节点（title 以「追忆」开头）→ kind=memory（唱片圆卡）
 * - edges：ParentStoryId → 子关系的连线表（渲染 SVG 连线用）
 */
function buildMainlineTopo(langDir, dataDir, refs) {
  const readJson = (name) => {
    try {
      return JSON.parse(readFileSync(join(langDir, name), 'utf8'))
    } catch {
      return null
    }
  }
  const story = readJson('story.json') ?? {}
  const ts = readJson('storychaptertimestamp.json') ?? {}
  const chap = readJson('storychapter.json') ?? {}
  // 读时间戳文本：tsId → 「雾月 千塔日 13:10」
  const tsOf = (id) => {
    const v = ts['StoryChapterTimeStamp.' + id + '.1']
    return typeof v === 'string' && v !== '' ? v : undefined
  }
  // 该行的时间键：仅当 f3 存在、与行 Id 同章段且 ts 行存在时才采信（ch10 的 B/C 线映射语义）；
  // 其余章的 f3 语义不同（可能指向别章 ts 行），一律用行 Id
  const tsIdOf = (r) => {
    if (r[3] !== undefined) {
      const id = Number(r[1])
      const f3 = Number(r[3])
      if (!Number.isNaN(f3) && Math.floor(f3 / 100) === Math.floor(id / 100) && tsOf(r[3]) !== undefined) return r[3]
    }
    return r[1]
  }
  const rows = decodeStoryTable(dataDir)
  if (rows === null || rows.length === 0) return null

  const scriptToRow = new Map(rows.map((r) => [r[2], r]))
  const byChapter = new Map()
  for (const r of rows) byChapter.set(r[4], [...(byChapter.get(r[4]) ?? []), r])

  const refIds = new Set(refs.map((r) => r.id))
  let prevTailTime // 上一章最后已知列时间（跨章继承：6.5 特别篇等无 ts 数据的章沿时间轴沿用）
  const chapters = [...byChapter.keys()].sort((a, b) => a - b).map((ch) => {
    const list = byChapter.get(ch)
    const children = new Map()
    for (const r of list) {
      for (const p of r.parents) {
        if (scriptToRow.has(p)) children.set(p, [...(children.get(p) ?? []), r])
      }
    }
    // depth：起点最长路分层（表序无环）
    const depthMemo = new Map()
    const depthOf = (r) => {
      if (depthMemo.has(r[2])) return depthMemo.get(r[2])
      depthMemo.set(r[2], 0) // 环保护
      let d = 0
      for (const p of r.parents) {
        const pr = scriptToRow.get(p)
        if (pr !== undefined) d = Math.max(d, depthOf(pr) + 1)
      }
      depthMemo.set(r[2], d)
      return d
    }
    // lane：非 BE 孩子围绕父车道按序展开；多父（汇合）取父车道均值为中心再展开；
    // IsBranch(BE/终局) 不占车道，但也记 lane（=父 lane），否则其孩子会因父未定位而全部落到 0 重叠
    const laneMemo = new Map()
    const beByParent = new Map()
    const walk = (r, lane) => {
      if (laneMemo.has(r[2])) return
      laneMemo.set(r[2], lane)
      const kids = children.get(r[2]) ?? []
      const lanesKids = kids.filter((k) => (k[10] ?? 0) !== 1)
      const bes = kids.filter((k) => (k[10] ?? 0) === 1)
      bes.forEach((b) => {
        if (laneMemo.has(b[2]) === false) laneMemo.set(b[2], lane)
      })
      // 2 分叉 → 上下对称展开（-1/+1）；其余居中分布
      const offsets =
        lanesKids.length === 2
          ? [-1, 1]
          : lanesKids.map((_, i) => i - Math.floor((lanesKids.length - 1) / 2))
      lanesKids.forEach((c, i) => {
        // 等该子节点的全部父节点都定位后：多父以父车道均值为中心，单父以父车道为基准，再按子序展开
        if (c.parents.every((p) => scriptToRow.has(p) === false || laneMemo.has(p))) {
          const pl = c.parents.map((p) => laneMemo.get(p)).filter((v) => v !== undefined)
          const center = pl.length > 0 ? pl.reduce((s, v) => s + v, 0) / pl.length : lane
          walk(c, center + offsets[i])
        }
      })
      if (bes.length > 0) beByParent.set(r[2], bes)
    }
    const roots = list.filter((r) => r.parents.length === 0).sort((a, b) => Number(a[11] ?? 0) - Number(b[11] ?? 0) || a.row - b.row)
    for (const root of roots) walk(root, 0)
    for (const r of list) {
      depthOf(r)
      walk(r, 0)
    }
    // BT 战斗节点 → bbm 脚本：bbm{显示章}_bt{序号}（显示章：表 1-6 直映，7=6.5 特别篇，8-10 → 07-09）
    const bbmCh = ch <= 6 ? String(ch).padStart(2, '0') : ch === 7 ? '06x5' : String(ch - 1).padStart(2, '0')
    const toNode = (r) => {
      const code = typeof story[r[5]] === 'string' ? story[r[5]] : String(r[1])
      // 关卡介绍：story 表该键同组 .2 字段（一句话简介，如「这是一朵终将燃起的火。」）
      const base = typeof r[5] === 'string' ? r[5].replace(/\.\d+$/, '') : ''
      const desc = base !== '' && typeof story[base + '.2'] === 'string' ? story[base + '.2'] : undefined
      const sid = r[2] !== undefined ? lowerScriptId(r[2]) : undefined
      let storyId = sid !== undefined && refIds.has(sid) ? sid : undefined
      if (storyId === undefined && (r[11] ?? 0) === 1) {
        // BT 战斗：表内 StoryId 与脚本名不一致，按 bbm{章}_{bt01} 约定回退匹配（BT01 → bt01）
        const bt = code.toLowerCase()
        const cand = bt.startsWith('bt') ? 'bbm' + bbmCh + '_' + bt : undefined
        if (cand !== undefined && refIds.has(cand)) storyId = cand
      }
      const title = typeof story[r[6]] === 'string' ? story[r[6]] : ''
      return {
        script: r[2] ?? String(r[1]),
        storyId,
        code,
        title,
        desc,
        kind: (r[11] ?? 0) === 1 ? 'battle' : title.startsWith('追忆') ? 'memory' : 'story',
        // 展示时间 = 节点自己的实际时间（own ts 行优先）；只有自己没有时才借用 f3 映射的排序时间
        time: tsOf(r[1]) ?? tsOf(tsIdOf(r)),
        depth: colSeq.cols.get(r[2] ?? String(r[1])) ?? depthMemo.get(r[2]) ?? 0,
        lane: laneMemo.get(r[2]) ?? 0,
      }
    }
    const beScripts = new Set([...beByParent.values()].flat().map((r) => r[2] ?? String(r[1])))
    // 列位分两套章规则（游戏内实测）：
    // · f3 章（如表 ch10，行带合法 f3=同章 tsId）：列 = 相同 f3 的节点同列（B/C 线与 A 线对齐，编号不对齐）
    // · 无 f3 章（ch1-9）：同编号（08A/08B/08C）合列；组序 = 组内最小行 Id；列胶囊 = 组内表序最后 own 时间
    // 无时间/无组的行回退「父列+1」；特别篇无链条则按表序递增。列号不压缩——空列由连线跨过。
    const colSeq = (() => {
      const m = new Map()
      const keyOf = (r) => r[2] ?? String(r[1])
      const codeKey = (r) => {
        const code = typeof story[r[5]] === 'string' ? story[r[5]] : String(r[1])
        return code.replace(/[A-Za-z]+$/, '') || code
      }
      const hasValidF3 = (r) => {
        if (r[3] === undefined) return false
        const id = Number(r[1])
        const f3 = Number(r[3])
        if (Number.isNaN(f3) || Math.floor(f3 / 100) !== Math.floor(id / 100)) return false
        return tsOf(r[3]) !== undefined
      }
      const nonBe = list.filter((r) => beScripts.has(keyOf(r)) === false)
      const useF3 = nonBe.some(hasValidF3)
      const colTimes = []
      if (useF3) {
        // f3 模式：相同合法 f3 → 同列；列序 = f3 数值
        const groups = new Map()
        for (const r of nonBe) {
          if (hasValidF3(r) === false) continue
          const g = groups.get(r[3]) ?? []
          g.push(r)
          groups.set(r[3], g)
        }
        ;[...groups.entries()]
          .sort((a, b) => Number(a[0]) - Number(b[0]) || a[1][0].row - b[1][0].row)
          .forEach(([tid, rows], i) => {
            const label = tsOf(tid)
            colTimes[i] = label !== undefined ? [label] : []
            rows.forEach((r) => m.set(keyOf(r), i))
          })
      } else {
        // 编号合组模式：同编号合列；组序 = 组内最小行 Id；胶囊 = 组内表序最后 own 时间（如 08 组 17:45）
        const groups = new Map()
        for (const r of nonBe) {
          const ck = codeKey(r)
          const g = groups.get(ck) ?? []
          g.push(r)
          groups.set(ck, g)
        }
        ;[...groups.values()]
          .map((rows) => ({
            rows,
            depth: Math.min(...rows.map((r) => depthMemo.get(r[2]) ?? 0)),
            minId: Math.min(...rows.map((r) => Number(r[1]))),
          }))
          .sort((a, b) => a.depth - b.depth || a.minId - b.minId || a.rows[0].row - b.rows[0].row)
          .forEach((g, i) => {
            let label
            for (const r of g.rows) {
              const t = tsOf(r[1])
              if (t !== undefined) label = t
            }
            colTimes[i] = label !== undefined ? [label] : []
            g.rows.forEach((r) => m.set(keyOf(r), i))
          })
      }
      // fallback：未分到组的行（无 f3 且无 own 时间的，如追忆/无时间戳行）——父列+1（递归）
      const colOf = (s, seen) => {
        const r = scriptToRow.get(s)
        if (r === undefined) return undefined
        const k = keyOf(r)
        if (m.has(k)) return m.get(k)
        if (seen.has(k)) return undefined
        seen.add(k)
        return assign(r, seen)
      }
      const codeGroups = new Map()
      let maxAssigned = -1
      const assign = (r, seen = new Set()) => {
        const k = keyOf(r)
        if (m.has(k)) return m.get(k)
        if (seen.has(k)) return undefined
        seen.add(k)
        let base = -1
        for (const p of r.parents) {
          const c = colOf(p, seen)
          if (c !== undefined) base = Math.max(base, c)
        }
        // 有父：父列+1；无父（如特别篇，无链条数据）：按表序接在已分配最大列之后
        let col = base >= 0 ? base + 1 : maxAssigned + 1
        const ck = codeKey(r)
        if (codeGroups.has(ck)) col = Math.max(col, codeGroups.get(ck))
        else codeGroups.set(ck, col)
        maxAssigned = Math.max(maxAssigned, col)
        m.set(k, col)
        return col
      }
      const pending = nonBe
        .filter((r) => m.has(keyOf(r)) === false)
        .sort((a, b) => (depthMemo.get(a[2]) ?? 0) - (depthMemo.get(b[2]) ?? 0) || a.row - b.row)
      for (const r of pending) assign(r)
      return { cols: m, colTimes }
    })()
    const nodes = list
      .filter((r) => beScripts.has(r[2] ?? String(r[1])) === false)
      .map((r) => {
        const node = toNode(r)
        const bes = beByParent.get(r[2])
        return bes !== undefined ? { ...node, be: bes.map(toNode) } : node
      })
    // 列内去重叠：同列节点按 lane 排序后，间距不足 0.55 行的依次向下推（追忆等同列多卡兜底）
    const byCol = new Map()
    for (const n of nodes) byCol.set(n.depth, [...(byCol.get(n.depth) ?? []), n])
    for (const arr of byCol.values()) {
      arr.sort((a, b) => a.lane - b.lane || (a.storyId ?? '').localeCompare(b.storyId ?? ''))
      for (let i = 1; i < arr.length; i++) {
        if (arr[i].lane - arr[i - 1].lane < 0.55) arr[i].lane = arr[i - 1].lane + 0.55
      }
    }
    const nodeByScript = new Map(nodes.map((n) => [n.script, n]))
    const edges = []
    for (const r of list) {
      const target = r[2] ?? String(r[1])
      if (beScripts.has(target)) continue // BE 叠在父卡内，不画连线
      for (const p of r.parents) {
        if (nodeByScript.has(p)) edges.push({ from: p, to: target })
      }
    }
    // 列时间胶囊数组按列号补齐（fallback 列无时间 → []）
    const maxCol = nodes.reduce((mx, n) => Math.max(mx, n.depth), -1)
    const colTimes = []
    for (let i = 0; i <= maxCol; i++) colTimes.push(colSeq.colTimes[i] ?? [])
    // 每列必有时间：无新时间戳的列（章末桥接行/6.5 特别篇等）沿时间轴继承左邻列时间；
    // 章首缺则继承上一章末列时间。carry = 最后已知时间。
    let carry = prevTailTime
    for (let i = 0; i < colTimes.length; i++) {
      if (colTimes[i].length === 0 && carry !== undefined) colTimes[i] = [carry]
      if (colTimes[i].length > 0) carry = colTimes[i][colTimes[i].length - 1]
    }
    prevTailTime = carry
    return {
      chapter: ch,
      label: typeof chap['StoryChapter.' + ch + '.1'] === 'string' ? chap['StoryChapter.' + ch + '.1'] : '第 ' + ch + ' 章',
      name: typeof chap['StoryChapter.' + ch + '.2'] === 'string' ? chap['StoryChapter.' + ch + '.2'] : '',
      era: typeof chap['StoryChapter.' + ch + '.3'] === 'string' ? chap['StoryChapter.' + ch + '.3'] : '',
      nodes,
      edges,
      colTimes,
    }
  })
  return { chapters }
}

/** STm01_08_a → stm01_08_a（脚本 id 统一小写） */
function lowerScriptId(s) {
  return s.toLowerCase()
}

function main() {
  const args = parseArgs(process.argv)
  const outDir = args.out ?? 'data-package'
  const diagnostics = diagnostics0

  mkdirSync(join(outDir, 'stories'), { recursive: true })
  mkdirSync(join(outDir, 'catalog'), { recursive: true })

  // 联系人先建：pm 标题需要联系人名
  const contacts = buildContacts(args.preset)
  const contactName = (cid) => {
    const c = contacts !== null ? contacts.find((x) => x.id === cid) : undefined
    return c !== undefined && c.name !== '' ? c.name : cid
  }

  // Chat 表（pm → 联系人 权威映射）
  const chatMap = decodeChatTable(args.data)

  const refs = []
  const storiesForSearch = [] // 预置检索索引用（ref 元数据 + 命令流）
  if (args.lua !== undefined) {
    const files = readdirSync(args.lua).filter((f) => /\.lua(\.txt)?$/i.test(f))
    for (const f of files) {
      const id = f.replace(/\.lua(\.txt)?$/i, '')
      try {
        const s = parseStoryFile(join(args.lua, f), id)
        const isPhone = s.refs.entry === 'phone'
        const chat = isPhone ? chatMap.get(id.toLowerCase()) : undefined
        const contactId = isPhone ? (chat !== undefined ? chat.contactId : s.refs.contactId ?? ownerIdOf(id)) : s.refs.contactId
        let title = s.title
        if (isPhone && (title === '' || title === undefined)) {
          const seq = id.slice(-2)
          title = contactName(contactId) + ' · 第' + seq + '话'
        }
        writeJson(join(outDir, 'stories', id + '.json'), {
          id: s.id,
          title,
          summary: s.summary,
          category: categoryOf(id),
          entry: s.refs.entry,
          locale: 'zh-CN',
          commands: s.commands,
          meta: {
            episodeId: s.episodeId,
            speakerIds: s.speakerIds,
            contactId,
            sceneHeadings: s.sceneHeadings,
          },
        })
        refs.push({
          id: s.id,
          title: title || s.id,
          summary: s.summary,
          file: 'stories/' + id + '.json',
          category: categoryOf(id),
          entry: s.refs.entry,
          ownerId: ownerIdOf(id),
          contactId,
          orderLabel: isPhone ? id.slice(-2) : undefined,
          episodeId: s.episodeId,
          hasBranch: s.hasBranch,
          commandCount: s.commands.length,
        })
        storiesForSearch.push({ ref: refs[refs.length - 1], commands: s.commands })
      } catch (err) {
        diagnostics.push({ level: 'error', code: 'PARSE_FAILED', message: id + ': ' + String(err) })
      }
    }
  }

  const speakers = buildSpeakers(args.preset)
  if (speakers !== null) writeJson(join(outDir, 'speakers.json'), speakers)
  if (contacts !== null) writeJson(join(outDir, 'contacts.json'), { contacts })

  // ==SEXn== 性别代词表（他/她、哥哥/姐姐……，来自 AvgUIText.SEX）
  const sexWords = buildSexWords(args.preset)
  if (sexWords !== null) writeJson(join(outDir, 'sex-words.json'), sexWords)

  // 随包预置检索索引（capabilities.search）：运行时免解析直读
  const searchDocs = []
  if (speakers !== null && storiesForSearch.length > 0) {
    const names = speakers.names
    for (const it of storiesForSearch) {
      try {
        searchDocs.push(...extractDocs(it.ref, it.commands, names))
      } catch (err) {
        diagnostics.push({ level: 'warn', code: 'SEARCH_EXTRACT_FAILED', message: it.ref.id + ': ' + String(err) })
      }
    }
  }
  if (searchDocs.length > 0) {
    mkdirSync(join(outDir, 'search'), { recursive: true })
    // 索引体积大（~10^5 句），不缩进落盘
    writeFileSync(join(outDir, 'search', 'search-index.json'), JSON.stringify({ docs: searchDocs }) + '\n', 'utf8')
  }

  if (args.lang !== undefined) {
    mkdirSync(join(outDir, 'text', 'zh-CN'), { recursive: true })
    for (const f of readdirSync(args.lang)) {
      if (f.endsWith('.json')) copyFileSync(join(args.lang, f), join(outDir, 'text', 'zh-CN', f))
    }
  }

  writeJson(join(outDir, 'catalog', 'collections.json'), { collections: buildCollections(refs) })
  writeJson(join(outDir, 'stories', 'index.json'), { stories: refs })

  // 主线线路图（Story 配置表：ParentStoryId 链 + 战斗/分支/时间胶囊）
  const topo = buildMainlineTopo(args.lang, args.data, refs)
  if (topo !== null) writeJson(join(outDir, 'catalog', 'mainline-topo.json'), topo)

  writeJson(join(outDir, 'manifest.json'), {
    schemaVersion: 3,
    packageId: 'stellasora-sample',
    name: '星塔旅人 剧情数据包',
    version: new Date().toISOString().slice(0, 10).split('-').join('.'),
    generatedAt: new Date().toISOString(),
    defaultLocale: 'zh-CN',
    locales: ['zh-CN'],
    capabilities: {
      stories: refs.length > 0,
      phone: refs.some((r) => r.entry === 'phone'),
      speakers: speakers !== null,
      contacts: contacts !== null,
      sexWords: sexWords !== null,
      commandSchema: false,
      assets: false,
      search: searchDocs.length > 0,
      branches: false,
    },
    paths: {
      collections: 'catalog/collections.json',
      storyIndex: 'stories/index.json',
      storiesDir: 'stories/',
      speakers: speakers !== null ? 'speakers.json' : undefined,
      contacts: contacts !== null ? 'contacts.json' : undefined,
      sexWords: sexWords !== null ? 'sex-words.json' : undefined,
      textDir: args.lang !== undefined ? 'text' : undefined,
      searchIndex: searchDocs.length > 0 ? 'search/search-index.json' : undefined,
    },
    attribution: {
      sourceName: '游戏解包数据（用户自备）',
      notice: '本数据包由用户自行生成，版权归游戏原权利方所有；仅供学习研究。',
    },
  })

  writeJson(join(outDir, 'diagnostics.json'), { items: diagnostics })

  console.log('剧本：' + refs.length + ' 篇')
  const count = (e) => refs.filter((r) => r.entry === e).length
  console.log('  phone=' + count('phone') + ' mixed=' + count('mixed') + ' bubble=' + count('bubble') + ' avg=' + count('avg'))
  console.log('分支篇目：' + refs.filter((r) => r.hasBranch).length)
  console.log('说话人：' + (speakers !== null ? Object.keys(speakers.names).length : 0))
  console.log('联系人：' + (contacts ? contacts.length : 0))
  console.log('诊断：' + diagnostics.length + ' 条')
  console.log('输出：' + outDir)
}

main()
