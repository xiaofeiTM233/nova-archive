/**
 * 一键数据包流水线：游戏 arcx → 解包 → LuaS 反编译 → 数据包 → 验收。
 *
 * 背景：2026-10-27 之前整条链靠 6 个手工步骤拼起来，踩过的坑：
 *   ① Out-File -Encoding utf8 给反编译文件加 BOM → parseLua 全线 PARSE_FAILED；
 *   ② tsc 增量产物未替换旧 .cjs（Rename-Item 到已存在文件抛 IOException）→ 跑了旧代码；
 *   ③ out\ 与 out\scripts\ 下出现两个同名包 → 读错包误判修复未生效（双包陷阱）；
 *   ④ preset 目录漏传/反编译失败 → speakers/contacts 静默为空（cg_npc 组名退回「CG 133」）；
 *   ⑤ fs.rmSync({recursive,force}) 在本机对部分目录**静默失败**（不抛异常但目录原样保留），
 *     「全清重建」形同虚设 → 用 rmDirSafe 手动递归删 + 删后断言。
 * 本脚本用 node 子进程串起全部步骤，每步机器验收，任何一步不合格立即退出非零码。
 *
 * 用法（在仓库根目录）：
 *   node scripts/build-pipeline.mjs                       # 全链（含解包）
 *   node scripts/build-pipeline.mjs --no-unpack           # 复用已有 verify-tmp/unpacked2
 *   node scripts/build-pipeline.mjs --out verify-tmp/pkg-v4
 *   node scripts/build-pipeline.mjs --deploy              # 构建后同步到 serve:data 的 story-data 根
 *   node scripts/build-pipeline.mjs --deploy <目录>        # 部署到指定目录
 *
 * 红线：产物只落 verify-tmp\pkg-* 与 --deploy 指定目录，绝不写 public/（数据不入库，见 .gitignore）。
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const VT = join(ROOT, 'verify-tmp')

// ---------- 参数 ----------
const argv = process.argv.slice(2)
const flag = (name) => argv.includes(`--${name}`)
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`)
  // 下一个 token 以 -- 开头说明是另一个旗标，不是本项的值（如 `--deploy --no-unpack`）
  return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
}
const OUT = resolve(opt('out', join(VT, 'pkg-full')))
const DO_UNPACK = !flag('no-unpack')

// ---------- 工具 ----------
const step = (n, msg) => console.log(`\n[步骤 ${n}] ${msg}`)
const die = (msg) => {
  console.error(`\n✗ 流水线中止：${msg}`)
  process.exit(1)
}
// rmSync 在本机 Windows 上对部分目录会**静默失败**（不抛异常但目录原样保留，
// 2026-10-27 实测 config-full/pkg-v4c 都复现）——「全清重建」必须用手动递归删，
// 并在删后断言；否则重建步骤会把旧文件当「已存在」跳过（双包/漏并的老根因）。
function rmDirSafe(dir) {
  if (!existsSync(dir)) return
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else unlinkSync(p)
    }
    rmdirSync(d)
  }
  walk(dir)
  if (existsSync(dir)) die(`目录删除后仍存在（rmSync 静默失败类问题）：${dir}`)
}
function run(cmd, args, { cwd = ROOT, what } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', windowsHide: true })
  if (r.status !== 0) {
    die(`${what ?? cmd} 退出码 ${r.status}\n${(r.stderr || r.stdout || '').slice(0, 2000)}`)
  }
  return `${r.stdout || ''}${r.stderr || ''}`
}
function findExe(candidates, probeArgs, what) {
  for (const c of candidates) {
    const r = spawnSync(c, probeArgs, { encoding: 'utf8', windowsHide: true })
    if (r.status === 0) return c
  }
  die(`找不到 ${what}，候选：${candidates.join(' , ')}`)
}

const JAVA = findExe(
  ['java', 'C:\\Program Files\\Java\\jdk-27\\bin\\java.exe', 'C:\\Program Files\\Java\\jdk-21\\bin\\java.exe'],
  ['-version'],
  'java（unluac 需要）',
)
const PY = findExe(['python', 'py'], ['-X', 'utf8', '-c', 'print(1)'], 'python（arcx 解包需要）')
const TSX = join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs')
if (!existsSync(TSX)) die(`缺 ${TSX}（pnpm install 可恢复）`)

// ---------- 步骤 1：解包 arcx ----------
const LUA2 = join(VT, 'unpacked2', 'lua2')
const DATA2 = join(VT, 'unpacked2', 'data2')
const CONFIG = join(LUA2, 'game', 'ui', 'avg', '_cn', 'config')
const PRESET = join(LUA2, 'game', 'ui', 'avg', '_cn', 'preset')
const BIN = join(DATA2, 'bin')
const LANG = join(DATA2, 'language', 'zh_cn')

if (DO_UNPACK) {
  step(1, '解包游戏 arcx（data + lua）')
  run(PY, ['-X', 'utf8', join(VT, '_run_unpack.py')], { what: 'python 解包' })
} else {
  step(1, '跳过解包（--no-unpack，复用 verify-tmp/unpacked2）')
}
for (const d of [CONFIG, PRESET, BIN, LANG]) {
  if (!existsSync(d)) die(`缺目录 ${d}（先跑一次不带 --no-unpack 的全链）`)
}
const configCount = readdirSync(CONFIG).filter((f) => f.endsWith('.lua')).length
console.log(`config ${configCount} 个剧本 / preset ${readdirSync(PRESET).filter((f) => f.endsWith('.lua')).length} 个 / bin ${readdirSync(BIN).length} 张表`)

// ---------- 步骤 2：hash 文件名还原 ----------
// 新版把一部分 lua 改成 16 位 hex 文件名放在 lua2 包根（HashName.lst 没收录它们，
// 解包脚本还原不出名字）。这些文件本身是标准 LuaS 字节码，头部的 source 调试串
// （@G:\novabuild\...\Config\XX.lua）就是原始路径——按它还原到 lua2-named 树。
// 2026-10-27 实测：1367 个 hash lua 解出 1363 个（4 个无 source），其中 418 个是
// 剧本 config（含主线 STm04-09 全部章节）——不还原它们主线就只有 00-03 章。
function restoreHashNames() {
  step(2, 'hash 文件名还原（LuaS source 串 → lua2-named）')
  const NAMED = join(VT, 'lua2-named')
  rmDirSafe(NAMED)
  const hashes = readdirSync(LUA2).filter((f) => /^[0-9a-f]{16}\.lua$/i.test(f))
  if (hashes.length === 0) {
    console.log('无 hash 命名 lua，跳过')
    return 0
  }
  let ok = 0
  const noSource = []
  for (const h of hashes) {
    const buf = readFileSync(join(LUA2, h))
    if (buf.subarray(0, 4).toString('latin1') !== '\x1bLua' || buf[4] !== 0x53) {
      noSource.push(h); continue
    }
    // 主 proto 的 source 字符串：p33=主闭包 nupvalues，p34=1 字节长度前缀（含尾 \0）
    const srcLen = buf[34]
    if (!srcLen) { noSource.push(h); continue }
    const src = buf.subarray(35, 35 + srcLen - 1).toString('latin1') // 去尾部 \0
    const m = /Config\\([^\\]+\.lua)$/i.exec(src)
    if (!m) { noSource.push(h); continue }
    const dest = join(NAMED, 'Game', 'UI', 'Avg', '_cn', 'Config', m[1])
    mkdirSync(join(NAMED, 'Game', 'UI', 'Avg', '_cn', 'Config'), { recursive: true })
    copyFileSync(join(LUA2, h), dest)
    ok++
  }
  console.log(`hash 还原：${ok}/${hashes.length}（无 source 或非 config：${noSource.length}）`)
  if (ok === 0 && hashes.length > 0) die('hash lua 一个都没还原成（LuaS source 解析失效？）')
  return ok
}
const hashRestored = restoreHashNames()

// ---------- 步骤 3：合并 config 全集（命名 + hash 还原）并去重 ----------
const CONFIG_FULL = join(VT, 'config-full')
step(3, `合并 config 全集 → verify-tmp\\config-full`)
rmDirSafe(CONFIG_FULL)
mkdirSync(CONFIG_FULL, { recursive: true })
for (const f of readdirSync(CONFIG).filter((f) => f.endsWith('.lua'))) {
  writeFileSync(join(CONFIG_FULL, f), readFileSync(join(CONFIG, f)))
}
let merged = 0
if (hashRestored > 0) {
  const namedCfg = join(VT, 'lua2-named', 'Game', 'UI', 'Avg', '_cn', 'Config')
  for (const f of readdirSync(namedCfg).filter((f) => f.endsWith('.lua'))) {
    // 命名 config 与 hash 还原名理论上零重叠（实测 208 + 418 = 626）；重叠时保留命名版
    if (!existsSync(join(CONFIG_FULL, f))) {
      copyFileSync(join(namedCfg, f), join(CONFIG_FULL, f))
      merged++
    }
  }
}
const fullCount = readdirSync(CONFIG_FULL).filter((f) => f.endsWith('.lua')).length
console.log(`config 全集：${fullCount} 个（命名 ${configCount} + hash 还原并入 ${merged}）`)
if (fullCount !== configCount + merged) die(`config 全集数量异常：${fullCount} ≠ ${configCount} + ${merged}`)

// ---------- 步骤 4：LuaS → 标准 5.3 重编码 ----------
function reencodeDir(inDir, outDir, tag) {
  step(4, `重编码 ${tag}（LuaS 变体 → 标准 5.3 chunk）`)
  rmDirSafe(outDir)
  mkdirSync(outDir, { recursive: true })
  const out = run('node', [join(VT, '_luas-reencode.cjs'), inDir, outDir], { what: 'reencode' })
  const m = /ok:\s*(\d+)\s+fail:\s*(\d+)/.exec(out)
  if (!m) die(`reencode 输出无法解析：${out.slice(0, 400)}`)
  const [, ok, fail] = m
  if (Number(fail) !== 0) die(`${tag} 重编码失败 ${fail} 个：\n${out.slice(0, 1500)}`)
  console.log(`${tag}: ${ok} ok / 0 fail`)
}
reencodeDir(CONFIG_FULL, join(VT, 'classes2'), 'config')
reencodeDir(PRESET, join(VT, 'classes-preset2'), 'preset')

// ---------- 步骤 5：unluac 反编译（Node 写文件，天然无 BOM） ----------
function decompileDir(classesDir, outDir, tag) {
  step(5, `unluac 反编译 ${tag}`)
  rmDirSafe(outDir)
  mkdirSync(outDir, { recursive: true })
  const classes = readdirSync(classesDir).filter((f) => f.endsWith('.class'))
  if (classes.length === 0) die(`${classesDir} 没有 .class`)
  const fails = []
  for (const f of classes) {
    const r = spawnSync(JAVA, ['-jar', join(VT, 'unluac.jar'), join(classesDir, f)], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    })
    if (r.status !== 0) {
      fails.push(`${f}: exit ${r.status}`)
      continue
    }
    const text = r.stdout ?? ''
    if (!/^return\s*\{/.test(text.replace(/^\uFEFF/, ''))) fails.push(`${f}: 输出不是 return {...}`)
    else writeFileSync(join(outDir, f.replace(/\.class$/, '.lua')), text, 'utf8') // utf8 无 BOM
  }
  if (fails.length) die(`${tag} 反编译失败 ${fails.length}/${classes.length}：\n${fails.slice(0, 10).join('\n')}`)
  console.log(`${tag}: ${classes.length} 个全部反编译成功（无 BOM）`)
}
decompileDir(join(VT, 'classes2'), join(VT, 'decompiled2'), 'config')
decompileDir(join(VT, 'classes-preset2'), join(VT, 'decompiled-preset2'), 'preset')

// ---------- 步骤 6：构建数据包（tsx 单进程，无 tsc 中间产物） ----------
step(6, '构建数据包')
rmDirSafe(OUT) // 杜绝双包：每次全清重建（rmSync 会静默失败）
// 官方布局文件在仓库外的父目录（游戏衍生数据不入库）：有了它线路图用官方列位/车道，
// 缺了回退推算布局（位置/时间胶囊/连线走向都会和官方观感不同）
const LAYOUT = join(ROOT, '..', 'mainline-layout.json')
const buildArgs = [
  TSX,
  join(ROOT, 'scripts', 'build-data-package.ts'),
  '--lua', CONFIG_FULL,
  '--decompiled', join(VT, 'decompiled2'),
  '--data', BIN,
  '--lang', LANG,
  '--preset', join(VT, 'decompiled-preset2'),
  '--out', OUT,
]
if (existsSync(LAYOUT)) buildArgs.push('--layout', LAYOUT)
else console.log(`  ⚠ 未找到 ${LAYOUT}，主线线路图将使用推算布局`)
run('node', buildArgs, { what: 'build-data-package' })

// ---------- 步骤 7：机器验收 ----------
step(7, '验收数据包')
const readJson = (p) => JSON.parse(readFileSync(join(OUT, p), 'utf8'))
const manifest = readJson('manifest.json')
const needCaps = ['stories', 'phone', 'speakers', 'contacts', 'sexWords', 'search']
const missingCaps = needCaps.filter((k) => manifest.capabilities?.[k] !== true)
if (missingCaps.length) die(`capabilities 缺 ${missingCaps.join(',')}——preset/decompiled 参数大概率没生效`)

const stories = readJson('stories/index.json').stories
const withCmd = stories.filter((s) => (s.commandCount ?? 0) > 0).length
const titled = stories.filter((s) => (s.title ?? '') !== '').length
console.log(`剧本 ${stories.length} 篇：带命令流 ${withCmd}、有标题 ${titled}`)
if (withCmd !== stories.length) die(`有 ${stories.length - withCmd} 篇 commandCount=0（反编译链断了？）`)
if (titled !== stories.length) die(`有 ${stories.length - titled} 篇无标题（SetIntro/firstTalk 提取失效？）`)

const contacts = readJson('contacts.json').contacts
const unnamed = contacts.filter((c) => (c.name ?? '') === '')
if (contacts.length === 0) die('contacts.json 为空')
if (unnamed.length) die(`contacts 有 ${unnamed.length}/${contacts.length} 条无名字（firstOf 单字符串形态回归？）`)
console.log(`联系人 ${contacts.length} 条全有名，如 ${contacts[0].id}=${contacts[0].name}`)

const names = readJson('speakers.json').names ?? {}
for (const [k, v] of Object.entries({ avg3_133: '波西亚', avg1_103: '琥珀' })) {
  if (!names[k]) die(`speakers 缺键 ${k}（AvgCharacter 反编译失效？）`)
  console.log(`speakers ${k}=${names[k]} ✓`)
}
// 编号撞车回归（用户发现的）：cg_npc133 的 NPC 是 avg3_133=波西亚，
// 而联系人/speakers 的 avg1_133=夏花 是另一套编号空间的人，绝不能互串。
if (names.avg3_133 === names.avg1_133) die('avg3_133 与 avg1_133 同名——NPC/联系人编号空间串了')

// 空名角色的归类回归：剧本里的 id "0"（旁白）与 "1"（玩家）没有任何名字，
// 只能靠 AvgCharacter 的 surfix 区分；漏了它们阅读器会渲染空白说话人
// （2026-11-14 用户发现的 STm10001_20「有话说但没说话人」）。
const speakersDoc = readJson('speakers.json')
const narrationIds = speakersDoc.narrationIds ?? []
const playerTalkIds = speakersDoc.player?.talkIds ?? []
if (!narrationIds.includes('0') || !playerTalkIds.includes('1')) {
  die(`说话人旁白/玩家归类丢失（narrationIds=${JSON.stringify(narrationIds)} talkIds=${JSON.stringify(playerTalkIds)}）——AvgCharacter surfix 解析失效？`)
}
console.log(`旁白 id ${narrationIds.join('/')}、玩家占位 id ${playerTalkIds.join('/')} ✓`)

// 性别代词表回归：值全空会让所有 ==SEXn== 掉到「TA」兜底（2026-11-14 用户第十章报告）。
// SEX1 固定是「她/他」，也拿它当性别取向的哨兵。
const sexWords = readJson('sex-words.json').words ?? {}
const sex1 = sexWords['1']
if (Object.keys(sexWords).length < 20 || sex1 === undefined || sex1.female === '' || sex1.male === '') {
  die(`sex-words.json 不全：${Object.keys(sexWords).length} 条，SEX1=${JSON.stringify(sex1)}——AvgUIText.SEX 解析失效？`)
}
if (sex1.female === sex1.male) die(`sex-words.json SEX1 男女词相同（${sex1.female}）——女主词/男主词取反了`)
console.log(`性别代词 ${Object.keys(sexWords).length} 条，SEX1 女=${sex1.female} 男=${sex1.male} ✓`)

// 战斗节点 → 战斗气泡关联回归：脚本名 BAmXX_BTnn 对应的 bbmXX_btnn 在包内时，节点必须挂上 storyId。
// 旧实现按章号算术推 bbm 前缀，完璧之庭（STm10001 系）全挂不上（2026-11-14 用户报告）。
const topoDoc = readJson('catalog/mainline-topo.json')
const bbmIds = new Set(stories.map((s) => s.id.toLowerCase()))
const battleNodes = (topoDoc.chapters ?? []).flatMap((c) => (c.nodes ?? []).filter((n) => n.kind === 'battle'))
const orphanBattles = []
for (const c of topoDoc.chapters ?? []) {
  for (const n of c.nodes ?? []) {
    if (n.kind !== 'battle' || n.storyId !== undefined) continue
    if (typeof n.script !== 'string' || !/^bam/i.test(n.script)) continue
    const cand = n.script.toLowerCase().replace(/^bam/, 'bbm')
    if (bbmIds.has(cand)) orphanBattles.push(`${c.chapter}/${n.code}→${cand}`)
  }
}
if (orphanBattles.length) die(`战斗节点漏挂战斗气泡：${orphanBattles.slice(0, 5).join('、')}`)
const linkedBattles = battleNodes.filter((n) => n.storyId !== undefined).length
console.log(`战斗节点 ${battleNodes.length} 个，已关联战斗气泡 ${linkedBattles} 个 ✓`)

const diags = readJson('diagnostics.json')
const diagCount = Array.isArray(diags) ? diags.length : (diags.diagnostics?.length ?? 0)
if (diagCount !== 0) die(`diagnostics 非零：${diagCount} 条`)

console.log(`\n✓ 流水线完成：${OUT}`)
console.log('  （红线自查：产物不在 public/ 下，不入库）')

// ---------- 步骤 8（可选）：部署到 serve:data 根 ----------
// 页面（BUILTIN_SOURCES demo-local → http://localhost:4174）吃的是
// scripts/serve-data.mjs 服务的 story-data 目录，不是 verify-tmp 里的包——
// 不部署页面就永远是旧数据（2026-10-27 用户「怎么没变」的根因）。
const DEPLOY = flag('deploy') ? resolve(opt('deploy', join(ROOT, '..', 'story-data'))) : null
if (DEPLOY) {
  step(8, `部署到 ${DEPLOY}`)
  if (resolve(DEPLOY) === resolve(OUT)) die('部署目录与输出目录相同，跳过自我覆盖')
  if (resolve(DEPLOY).endsWith('public') || resolve(DEPLOY).startsWith(join(ROOT, 'public'))) {
    die('红线：禁止部署进 public/（数据不入库）')
  }
  if (!existsSync(DEPLOY)) {
    console.warn(`⚠ ${DEPLOY} 不是既有数据目录（正常应为 <工作目录>\\story-data）`)
  }
  // 不用 shell 拷贝：① fs.cpSync 在本机对已存在目标抛 errno=0 假错误；② PowerShell
  // Copy-Item -LiteralPath 不展开通配符（'...\*' 字面量不存在→静默无操作），且 cmdlet
  // 错误不设非零退出码，run() 拦不住（2026-10-27 部署步 ENOENT 的根因）。
  // 直接 node 递归复制：unlink 目标同名文件后 copyFileSync，天然全清无孤儿。
  // 全清重建：只增不删的复制会残留旧版孤儿文件（如 10.14 的 388 个已废弃剧本 json），
  // 制造「数据缺一大半」假象（2026-10-27 用户 m03308 的根因）。
  const copyOver = (src, dest) => {
    mkdirSync(dest, { recursive: true })
    for (const e of readdirSync(src, { withFileTypes: true })) {
      const s = join(src, e.name), d = join(dest, e.name)
      if (e.isDirectory()) copyOver(s, d)
      else {
        if (existsSync(d)) unlinkSync(d)
        copyFileSync(s, d)
      }
    }
  }
  for (const sub of ['catalog', 'stories', 'text', 'search']) {
    const d = join(DEPLOY, sub)
    if (existsSync(d)) rmDirSafe(d)
  }
  copyOver(OUT, DEPLOY)
  // 验收：index 引用的每个剧本文件都必须在磁盘上（防孤儿/缺失双向出错）
  const idx = JSON.parse(readFileSync(join(DEPLOY, 'stories', 'index.json'), 'utf8')).stories
  const files = new Set(readdirSync(join(DEPLOY, 'stories')))
  const missing = idx.filter(s => !files.has(`${s.id}.json`))
  if (missing.length) die(`部署后 index 有 ${missing.length} 篇缺文件: ${missing.slice(0, 5).map(s => s.id).join(',')}`)
  console.log(`部署一致性 OK（index ${idx.length} 篇 / 磁盘 ${files.size} 文件）`)
  const served = JSON.parse(readFileSync(join(DEPLOY, 'manifest.json'), 'utf8'))
  if (served.version !== manifest.version) die(`部署后版本不一致：${served.version} ≠ ${manifest.version}`)
  console.log(`已部署 story-data（manifest ${served.version}）；serve:data 若在跑，刷新页面即可见`)
}
