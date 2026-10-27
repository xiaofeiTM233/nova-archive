/**
 * 一键数据包流水线：游戏 arcx → 解包 → LuaS 反编译 → 数据包 → 验收。
 *
 * 背景：2026-10-27 之前整条链靠 6 个手工步骤拼起来，踩过的坑：
 *   ① Out-File -Encoding utf8 给反编译文件加 BOM → parseLua 全线 PARSE_FAILED；
 *   ② tsc 增量产物未替换旧 .cjs（Rename-Item 到已存在文件抛 IOException）→ 跑了旧代码；
 *   ③ out\ 与 out\scripts\ 下出现两个同名包 → 读错包误判修复未生效（双包陷阱）；
 *   ④ preset 目录漏传/反编译失败 → speakers/contacts 静默为空（cg_npc 组名退回「CG 133」）。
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
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const VT = join(ROOT, 'verify-tmp')

// ---------- 参数 ----------
const argv = process.argv.slice(2)
const flag = (name) => argv.includes(`--${name}`)
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback
}
const OUT = resolve(opt('out', join(VT, 'pkg-full')))
const DO_UNPACK = !flag('no-unpack')

// ---------- 工具 ----------
const step = (n, msg) => console.log(`\n[步骤 ${n}] ${msg}`)
const die = (msg) => {
  console.error(`\n✗ 流水线中止：${msg}`)
  process.exit(1)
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

// ---------- 步骤 2：LuaS → 标准 5.3 重编码 ----------
function reencodeDir(inDir, outDir, tag) {
  step(2, `重编码 ${tag}（LuaS 变体 → 标准 5.3 chunk）`)
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })
  const out = run('node', [join(VT, '_luas-reencode.cjs'), inDir, outDir], { what: 'reencode' })
  const m = /ok:\s*(\d+)\s+fail:\s*(\d+)/.exec(out)
  if (!m) die(`reencode 输出无法解析：${out.slice(0, 400)}`)
  const [, ok, fail] = m
  if (Number(fail) !== 0) die(`${tag} 重编码失败 ${fail} 个：\n${out.slice(0, 1500)}`)
  console.log(`${tag}: ${ok} ok / 0 fail`)
}
reencodeDir(CONFIG, join(VT, 'classes2'), 'config')
reencodeDir(PRESET, join(VT, 'classes-preset2'), 'preset')

// ---------- 步骤 3：unluac 反编译（Node 写文件，天然无 BOM） ----------
function decompileDir(classesDir, outDir, tag) {
  step(3, `unluac 反编译 ${tag}`)
  rmSync(outDir, { recursive: true, force: true })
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

// ---------- 步骤 4：构建数据包（tsx 单进程，无 tsc 中间产物） ----------
step(4, '构建数据包')
rmSync(OUT, { recursive: true, force: true }) // 杜绝双包：每次全清重建
run('node', [
  TSX,
  join(ROOT, 'scripts', 'build-data-package.ts'),
  '--lua', CONFIG,
  '--decompiled', join(VT, 'decompiled2'),
  '--data', BIN,
  '--lang', LANG,
  '--preset', join(VT, 'decompiled-preset2'),
  '--out', OUT,
], { what: 'build-data-package' })

// ---------- 步骤 5：机器验收 ----------
step(5, '验收数据包')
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

const diags = readJson('diagnostics.json')
const diagCount = Array.isArray(diags) ? diags.length : (diags.diagnostics?.length ?? 0)
if (diagCount !== 0) die(`diagnostics 非零：${diagCount} 条`)

console.log(`\n✓ 流水线完成：${OUT}`)
console.log('  （红线自查：产物不在 public/ 下，不入库）')

// ---------- 步骤 6（可选）：部署到 serve:data 根 ----------
// 页面（BUILTIN_SOURCES demo-local → http://localhost:4174）吃的是
// scripts/serve-data.mjs 服务的 story-data 目录，不是 verify-tmp 里的包——
// 不部署页面就永远是旧数据（2026-10-27 用户「怎么没变」的根因）。
const DEPLOY = flag('deploy') ? resolve(opt('deploy', join(ROOT, '..', 'story-data'))) : null
if (DEPLOY) {
  step(6, `部署到 ${DEPLOY}`)
  if (resolve(DEPLOY) === resolve(OUT)) die('部署目录与输出目录相同，跳过自我覆盖')
  if (resolve(DEPLOY).endsWith('public') || resolve(DEPLOY).startsWith(join(ROOT, 'public'))) {
    die('红线：禁止部署进 public/（数据不入库）')
  }
  if (!existsSync(DEPLOY)) {
    console.warn(`⚠ ${DEPLOY} 不是既有数据目录（正常应为 <工作目录>\\story-data）`)
  }
  // node 的 fs.cpSync 在本机对已存在目标文件抛 "Error: , The operation completed
  // successfully. '\\?\...'"（errno=0 假错误，甚至带进程崩溃 0xC0000409）——不用它，
  // 直接走 node:child_process 调 PowerShell Copy-Item（2026-10-27 部署步骤踩坑）。
  // 全清重建：Copy-Item 只增不删，旧版本的孤儿文件（如 10.14 留下的 388 个
  // 已废弃剧本 json）会残留在 stories/ 里，制造「数据缺一大半」的假象
  // （2026-10-27 用户 m03308 的根因）。先删掉全部产物子目录再复制。
  const dq = DEPLOY.replace(/'/g, "''")
  const fresh = `Remove-Item -Recurse -Force -LiteralPath '${dq}\\catalog','${dq}\\stories','${dq}\\text','${dq}\\search' -ErrorAction SilentlyContinue; ` +
    `Copy-Item -Recurse -Force -LiteralPath '${OUT.replace(/'/g, "''")}\\*' -Destination '${dq}'`
  run('powershell', ['-NoProfile', '-Command', fresh], { what: '全清重建部署' })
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
