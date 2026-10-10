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
    if (!f.endsWith('.bin')) continue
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
 * 主线线路图数据（对齐参考站设计）：
 * - 节点来源：story 表主线行（id 100-999 / 1000-1099），编号 col4：BT*=战斗节点，其余=剧情节点
 * - 时间胶囊：StoryChapterTimeStamp.{storyId}.1
 * - 章节名：StoryChapter.{n}.1/2/3
 * - storyId 回链：同章 stm{nn}_* 脚本中按标题匹配（匹配不到则不可点）
 * - 章节补齐：目录树中存在但 story 表无行的章（如序章 00），直接用脚本条目生成剧情节点
 */
function buildMainlineTopo(langDir, refs) {
  if (langDir === undefined) return null
  const readJson = (name) => {
    try {
      return JSON.parse(readFileSync(join(langDir, name), 'utf8'))
    } catch {
      return null
    }
  }
  const story = readJson('story.json')
  if (story === null) return null
  const ts = readJson('storychaptertimestamp.json') ?? {}
  const chap = readJson('storychapter.json') ?? {}

  const ids = [...new Set(Object.keys(story).map((k) => Number.parseInt(k.split('.')[1])))]
    .filter((x) => !Number.isNaN(x))
    .filter((x) => (x >= 100 && x <= 999) || (x >= 1000 && x <= 1099))
    .sort((a, b) => a - b)

  const byChapter = new Map()
  for (const id of ids) {
    const ch = id <= 999 ? Math.floor(id / 100) : 10
    byChapter.set(ch, [...(byChapter.get(ch) ?? []), id])
  }

  // 补齐：目录树里有、story 表没有的章（如序章 00）
  const seenChapters = new Set(byChapter.keys())
  for (const r of refs) {
    const m = r.id.match(/^stm(\d{2})_/)
    if (m !== null) {
      const ch = Number.parseInt(m[1], 10)
      if (!seenChapters.has(ch)) byChapter.set(ch, [])
    }
  }

  const pad2 = (n) => String(n).padStart(2, '0')
  const chapters = [...byChapter.keys()].sort((a, b) => a - b).map((ch) => {
    const label = chap['StoryChapter.' + ch + '.1'] ?? '第 ' + ch + ' 章'
    const name = chap['StoryChapter.' + ch + '.2'] ?? ''
    const era = chap['StoryChapter.' + ch + '.3'] ?? ''
    const rowIds = byChapter.get(ch) ?? []
    // 同章脚本候选（按标题回链）
    const candidates = refs.filter((r) => r.id.startsWith('stm' + pad2(ch) + '_'))
    const used = new Set()
    const nodes = rowIds.map((id) => {
      const code = typeof story['Story.' + id + '.4'] === 'string' ? story['Story.' + id + '.4'] : String(id)
      const title = typeof story['Story.' + id + '.1'] === 'string' ? story['Story.' + id + '.1'] : ''
      const time = typeof ts['StoryChapterTimeStamp.' + id + '.1'] === 'string' ? ts['StoryChapterTimeStamp.' + id + '.1'] : undefined
      const hit = candidates.find((r) => r.title === title && !used.has(r.id))
      if (hit !== undefined) used.add(hit.id)
      return {
        storyId: hit !== undefined ? hit.id : undefined,
        code,
        title,
        kind: code.startsWith('BT') ? 'battle' : 'story',
        time,
      }
    })
    // story 表无行的章：全部脚本按顺序生成剧情节点
    if (rowIds.length === 0) {
      candidates.forEach((r, i) => {
        nodes.push({ storyId: r.id, code: r.orderLabel ?? pad2(i + 1), title: r.title, kind: 'story' })
      })
    }
    return { chapter: ch, label, name, era, nodes }
  })
  return { chapters }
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
      } catch (err) {
        diagnostics.push({ level: 'error', code: 'PARSE_FAILED', message: id + ': ' + String(err) })
      }
    }
  }

  const speakers = buildSpeakers(args.preset)
  if (speakers !== null) writeJson(join(outDir, 'speakers.json'), speakers)
  if (contacts !== null) writeJson(join(outDir, 'contacts.json'), { contacts })

  if (args.lang !== undefined) {
    mkdirSync(join(outDir, 'text', 'zh-CN'), { recursive: true })
    for (const f of readdirSync(args.lang)) {
      if (f.endsWith('.json')) copyFileSync(join(args.lang, f), join(outDir, 'text', 'zh-CN', f))
    }
  }

  writeJson(join(outDir, 'catalog', 'collections.json'), { collections: buildCollections(refs) })
  writeJson(join(outDir, 'stories', 'index.json'), { stories: refs })

  // 主线线路图（story 表：编号 BT*=战斗，StoryChapterTimeStamp=时间胶囊）
  const topo = buildMainlineTopo(args.lang, refs)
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
      commandSchema: false,
      assets: false,
      search: false,
      branches: false,
    },
    paths: {
      collections: 'catalog/collections.json',
      storyIndex: 'stories/index.json',
      storiesDir: 'stories/',
      speakers: speakers !== null ? 'speakers.json' : undefined,
      contacts: contacts !== null ? 'contacts.json' : undefined,
      textDir: args.lang !== undefined ? 'text' : undefined,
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
