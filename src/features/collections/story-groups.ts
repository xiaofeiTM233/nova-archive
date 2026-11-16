/**
 * 剧情 → 卡片分组（纯函数，无 React、无 IO）。
 *
 * 「一张卡片 = 一组相关篇目」：心链按旅人、旅人剧情按故事集、诺瓦异闻按章、
 * 活动按期、主线按章、委托与战斗气泡一篇一卡。分组规则全部在这里，
 * 界面只负责画（docs/ui-spec.md §12.14）。
 *
 * 数据事实（2026-10-21 实测本仓 `story-data`，596 篇）：
 * - 主线 171 篇 / 10 组（2–56 篇）：目录章组；组 id 即章号，章名取 `StoryChapter` 文本表。
 * - 诺瓦异闻 56 篇 / 18 组（3–4 篇）：`stsp_NN_xx` → `stsp_NN`；档名取 `StorySetChapter` 表。
 * - 心链 63 篇 / 40 组（1–2 篇）：`ownerId`（`pm10301` → `103`），档名由 contacts/speakers 还原。
 * - 旅人剧情 128 篇：`cg_<角色>_xx` 与 `cg_npc<编号>_xx` 按所有者归组（1–3 篇）。
 * - 秘纹故事 24 篇：`cg_discNNNN`，一篇一卡。
 * - 活动 106 篇 / 12 组（1–13 篇）：篇目 id `stev_01_xx` → `stev_01`；期次卡面图与逐篇预览图都来自数据包对照表（`catalog/activity-themes.json`）。
 * - 其它：`gd_gacha`（抽卡演示，19 句）——目录树塞在活动目录里但没有期次归属，一篇一卡。
 * - 委托 17 篇 / 17 组、战斗气泡 31 篇 / 31 组：篇目 id 各自成组。
 *
 * 分类归属由 `collection-meta.ts` 的 `idPrefix` 决定（目录树粒度比分类粗：
 * 诺瓦异闻被塞进主线最后一组、秘纹故事混在 CG 目录里），所以先把篇目按前缀认领，
 * 再在分类内部成组。
 *
 * 分组**不读单篇正文**：id/标题/目录树/统计字段就够，因此卡片列表一次渲染完，不必等 596 篇 IO。
 * 每篇的「句子数」取 `StoryRef.commandCount`（构建数据包时已预算，非运行时统计）。
 */
import type { ActivityTheme, Collection, MainlineChapterRef, StoryRef } from '@/core/data/types'

import { claimsStory, collectionMeta, keyOfCollection, type CollectionKey } from './collection-meta'
import { portraitAssetName, previewAssetName, secretBannerName } from './preview-assets'

/** 分组只用到 `Collection.groups[].stories[]` 的这几项 —— 用结构子集接收，便于纯函数单测。 */
export type GroupingStoryRef = Pick<
  StoryRef,
  'id' | 'title' | 'ownerId' | 'contactId' | 'commandCount' | 'summary'
>
export type GroupingGroup = Pick<Collection['groups'][number], 'id' | 'title' | 'subtitle'> & {
  stories: GroupingStoryRef[]
}
export type GroupingCollection = Pick<Collection, 'kind'> & { groups: GroupingGroup[] }

/** 组内篇目：name 是「组内显示名」（已剥掉公共前后缀），lines 是该篇句子数。 */
export interface StorySetItem {
  id: string
  name: string
  /** 句子数（来自 commandCount；undefined / 0 不渲染） */
  lines?: number
  /** 剧情简介，仅用于给「同名同卡」的篇目补限定语（`disambiguate`） */
  summary?: string
  /** hover 预览图名（ennead friendlyName，由 `previewAssetName` 从 id 推导；不认识的前缀不出现该键） */
  preview?: string
}

/** 一张卡片 = 一组篇目。 */
export interface StorySet {
  /** 组内稳定 id：目录组 id / 所有者 id / 活动期次 … */
  key: string
  /** 卡片头名称（旅人名 / 故事集名 / 异闻篇名 / 章名） */
  title: string
  /** 卡片头副标（章副题、CG 张数等；留空不渲染） */
  subtitle?: string
  // 年份（纪年，如「星塔历 996 年」；主线章卡「N 篇」前面显示）
  era?: string
  /** 整组共用的 hover 预览图（主线章横幅；组内各篇没有自己的素材时用它） */
  banner?: string
  /**
   * 卡面图的裁法：`framed` = 带硬边框的卡面（`banner_StorySet_*`，按卡面裁法裁掉外框），
   * `cover` = 满幅插画（`outfit_*_d`，铺满不裁）。缺省按 `framed`。
   */
  bannerFit?: 'framed' | 'cover'
  /**
   * 侧边竖版立绘（`head_*_XL`）：旅人剧情 / 员工手册卡的左侧海报，与主线侧海报同版式。
   */
  portrait?: string
  // 章节竖版海报素材名（`chapter_stage_01`，主线选章同款竖图）：只有主线组有，
  // 卡片左侧用它当侧边海报（纯图，素材自带的边框由卡片裁掉）
  stageImage?: string
  items: StorySetItem[]
}

/** 一个分类页要画的全部卡片 + 头部统计。 */
export interface CollectionGroups {
  key: CollectionKey
  label: string
  tagline: string
  tone: string
  /** 与 `tone` 同值的十六进制（圆点 / 徽章描边走内联 style） */
  color: string
  /** 深一档的同色，色带底专用（白字 ≥4.5:1）；见 `collection-meta.ts` 的 `colorInk` */
  colorInk: string
  /** 「40 位旅人 · 共 63 篇」里的 40 */
  groupCount: number
  /** 「位旅人 / 个故事集 / 期活动 …」 */
  groupNoun: string
  /** 共多少篇 */
  storyCount: number
  sets: StorySet[]
}

/* ------------------------------------------------------------------ */
/* 篇名归一                                                             */
/* ------------------------------------------------------------------ */

/** 上下中篇 / 其一二三 后缀：`寻猫记 上`、`刀尖之寒 其一`。 */
const PART_RE = /[\s·・]*(后日谈|前篇|后篇|其[一二三四五六七八九十]+|上|中|下|序|终)$/

/** 分篇后缀 → 组内排序号 + 行内显示名。用一张表而不是两个平行数组，改一处不会错位。 */
const PART_TABLE: Record<string, { rank: number; label: string }> = {
  序: { rank: 1, label: '序章' },
  前篇: { rank: 2, label: '前篇' },
  上: { rank: 3, label: '其一' },
  中: { rank: 4, label: '其二' },
  后篇: { rank: 5, label: '后篇' },
  下: { rank: 6, label: '其三' },
  终: { rank: 7, label: '终章' },
  后日谈: { rank: 8, label: '后日谈' },
}

/** 剥掉上下中篇后缀；`寻猫记 上` → `寻猫记`。 */
export function baseTitle(title: string): string {
  const trimmed = title.trim()
  return trimmed.replace(PART_RE, '').trim() || trimmed
}

/** 篇名里的「上/中/下」序号，用于组内排序。 */
function partRank(title: string): number {
  const m = title.trim().match(PART_RE)
  if (m === null) return 0
  return PART_TABLE[m[1]]?.rank ?? 0
}

/**
 * 组内显示名：保留篇名全貌，只把「上下中篇」后缀换成更短的「其一/其二…」。
 *
 * 曾经这里把公共前缀剥掉只留「上/中/下」，结果行里只剩一个字，看不出是哪一篇；
 * 卡片头已经写了合集名，行内再重复一次合集名反而累赘也更长，所以只动后缀：
 * `寻猫记 上` → `寻猫记 · 其一`。没有分篇后缀的篇名原样返回。
 */
export function partName(title: string): string {
  const t = title.trim()
  const m = t.match(PART_RE)
  if (m === null) return t
  const label = PART_TABLE[m[1]]?.label ?? m[1]
  const head = t.slice(0, t.length - m[0].length).trim()
  return head === '' ? label : `${head} · ${label}`
}

/* ------------------------------------------------------------------ */
/* 入口：整包 → 每个分类的分组                                           */
/* ------------------------------------------------------------------ */

export interface BuildInput {
  collections: GroupingCollection[]
  storyIndex: GroupingStoryRef[]
  /** 说话人 id → 显示名（`avg1_103` → 琥珀），心链 / CG 卡片档名的兜底来源 */
  speakerNames: Record<string, string>
  /** 手机联系人 id → 联系人（档名与签名优先来源） */
  contactById: Record<string, { name: string; signature?: string }>
  // 章名文本表：`StoryChapter.1` → { title: '第一章', subtitle: '没有记忆的生物', era: '星塔历 996 年' }
  chapterById: Record<string, { title?: string; subtitle?: string; era?: string }>
  /** 诺瓦异闻章表：`StorySetChapter.1001` → { title: '#01', subtitle: '刀尖之寒，掌心之暖' } */
  novaChapterById?: Record<string, { title?: string; subtitle?: string }>
  /**
   * 主线篇目 id（小写）→ 所属章节旁证（章名 / 副题 / 章节竖版图 / 预览横幅）；来源是 `useMainlineNodeInfo()` 的 `chapterByStoryId`，缺省时主线组没有竖版海报，章名退回 `StoryChapter` 文本表。
   * 不按章号直接取：目录组 id 与线路图的 `chapter` 不是一套编号（线路图把插在中间的特别篇也算一章），两边唯一共有的键是篇目 id。
   */
  mainlineChapterByStoryId?: Record<string, MainlineChapterRef>
  /**
   * 活动期次对照表：期次号 → 该期活动主题（含卡面横幅素材名）。
   *
   * 来源是数据包的 `catalog/activity-themes.json`（由游戏内 `ActivityStory` / `ActivityStoryChapter`
   * 两张表读出）：期次号与活动主题 id **没有推导关系**（第 1 期 11100、第 2 期 20101、第 3 期 10104），
   * 所以前端不写死对照表。缺省时活动卡不出图。
   */
  activityThemeByPeriod?: Record<number, ActivityTheme>
  /** 活动篇目 id（小写）→ 逐篇插图素材名（游戏内 `Icon/ActivityStory/ep_eventNN_MM`） */
  activityImageByStoryId?: Record<string, string>
}

type DirGroup = { id: string; title: string; subtitle?: string; refs: GroupingStoryRef[] }

/**
 * 把整个数据包切成「每个分类的卡片列表」。
 *
 * 两级归属：先按目录树 `kind` **和** 分类的 `idPrefix` 把篇目认领到分类
 * （同一篇目录里只出现一次，但目录粒度比分类粗——`cg` 目录里混着立绘、
 * 主线目录里混着诺瓦异闻）；目录树没覆盖到的篇目再按 `storyIndex` 的 id 前缀兜底认领，
 * 保证 596 篇不会有任何一篇凭空消失。
 */
export function buildAllGroups(input: BuildInput): Map<CollectionKey, CollectionGroups> {
  const indexById = new Map(input.storyIndex.map((r) => [r.id, r]))

  /** 分类 → 目录组（已过滤成本分类的篇目） */
  const buckets = new Map<CollectionKey, DirGroup[]>()
  const claimed = new Set<string>()
  /** 同分类内按篇目 id 兜底成组时用（无目录分组可用） */
  const orphans = new Map<CollectionKey, GroupingStoryRef[]>()

  const addTo = (map: Map<CollectionKey, GroupingStoryRef[]>, key: CollectionKey, refs: GroupingStoryRef[]) => {
    const list = map.get(key) ?? []
    list.push(...refs)
    map.set(key, list)
  }

  for (const c of input.collections) {
    for (const g of c.groups) {
      const refs = g.stories.map((s) => indexById.get(s.id) ?? s)
      // 一个目录 kind 可能服务多个分类（`cg` 目录里混着立绘、主线目录里混着诺瓦异闻），
      // 所以按「所有声明了该 kind 的分类」逐个用 idPrefix 判定，命中即归入，都不中再按前缀兜底。
      const candidates = COLLECTION_META_KEYS.map(collectionMeta).filter(
        (m) => m.collectionKinds.includes(c.kind) && m.idPrefix !== undefined,
      )
      const byKey = new Map<CollectionKey, GroupingStoryRef[]>()
      for (const r of refs) {
        // 显式排除优先于目录树：目录树会把 `gd_gacha` 这类杂项塞进活动目录
        const hit = isOtherId(r.id) ? undefined : candidates.find((m) => claimsStory(m, r.id))
        const key = isOtherId(r.id) ? 'other' : hit !== undefined ? hit.key : directoryKey(c.kind)
        if (key === null) continue
        addTo(byKey, key, [r])
        claimed.add(r.id)
      }
      for (const [key, list] of byKey) {
        const bucket = buckets.get(key) ?? []
        bucket.push({ id: g.id, title: g.title, subtitle: g.subtitle, refs: list })
        buckets.set(key, bucket)
      }
    }
  }

  // 目录树完全没提到的篇目：按 id 前缀兜底；认不出来的落在 `other`（「其它」分类）
  for (const r of input.storyIndex) {
    if (claimed.has(r.id)) continue
    const key = isOtherId(r.id) ? 'other' : keyByPrefix(r.id) ?? 'other'
    addTo(orphans, key, [r])
    claimed.add(r.id)
  }

  const out = new Map<CollectionKey, CollectionGroups>()
  for (const meta of COLLECTION_META_KEYS) {
    const dirGroups = buckets.get(meta) ?? []
    const extra = orphans.get(meta) ?? []
    if (dirGroups.length === 0 && extra.length === 0) continue
    const sets = buildSetsFor(meta, dirGroups, extra, input)
      .filter((s) => s.items.length > 0)
      // 同卡同名的篇目补限定语：数据里真有同名不同篇（见 `disambiguate`）
      .map(disambiguate)
      // hover 预览图名：多数篇目从 id 推导，活动篇目读数据包的逐篇图对照（见 `previewAssetName`）
      .map((s) => withPreview(s, input))
    if (sets.length === 0) continue
    const m = collectionMeta(meta)
    out.set(meta, {
      key: meta,
      label: m.label,
      tagline: m.tagline,
      tone: m.tone,
      color: m.color,
      colorInk: m.colorInk,
      groupCount: sets.length,
      groupNoun: m.groupNoun,
      storyCount: sets.reduce((n, s) => n + s.items.length, 0),
      sets,
    })
  }
  return out
}

/** 全部已登记分类的稳定顺序（决定分类切换条的次序）。 */
const COLLECTION_META_KEYS: CollectionKey[] = [
  'mainline',
  'event',
  'nova',
  'heartlink',
  'cg',
  'cg-npc',
  'cg-standee',
  'battle-bubble',
  'other',
]

/**
 * 显式改投「其它」的篇目：目录树给了别的分类、但它不该占那个分类的位置。
 *
 * - `gd_gacha`（抽卡演示，19 句，无标题无所有者）：目录树把它塞进活动目录的 `all/全部` 组，
 *   但它既不是活动期次（`stev_NN_xx`）也不是任何分类的依据；
 * - `st_sys*`（回归引导 / 士兵介绍这类系统剧情）：同样被目录树归进活动目录，
 *   但和活动期次无关，留在活动里会让活动页多出不是活动的卡；
 * - `dp_*`（单人 / 多人委托）：不单开分类，合并成一张「委托」卡放在「其它」里（见 `groupOther`）。
 */
const OTHER_IDS: ReadonlySet<string> = new Set(['gd_gacha'])
const OTHER_PREFIXES: readonly string[] = ['st_sys', 'dp_']

function isOtherId(id: string): boolean {
  const lower = id.toLowerCase()
  return OTHER_IDS.has(lower) || OTHER_PREFIXES.some((p) => lower.startsWith(p))
}

/** 篇目 id → 分类（目录树没标或标错时的兜底）。前缀越长越优先，`cg_disc`/`cg_npc` 先于 `cg`。 */
const PREFIX_KEYS: Array<[string, CollectionKey]> = [
  ['cg_disc', 'cg-standee'],
  ['cg_npc', 'cg-npc'],
  ['cg_', 'cg'],
  ['stm', 'mainline'],
  ['stsp', 'nova'],
  ['pm', 'heartlink'],
  ['stev', 'event'],
  ['dp_', 'other'],
  ['bbm', 'battle-bubble'],
]

function keyByPrefix(id: string): CollectionKey | null {
  // /i 同款理由：大写开头的大写 hash 还原 id（CG_110_01 / DP_single04 / BBm04_BT01）
  // 也要能兜到分类，前缀表全是小写，统一小写比较。
  const lower = id.toLowerCase()
  for (const [p, key] of PREFIX_KEYS) if (lower.startsWith(p)) return key
  return null
}

/**
 * 目录 kind → 主分类（没有 `idPrefix` 的分类专属的那个）。
 * `cg` 目录的主分类是 `cg`、主线目录是 `mainline`；写错就等于把篇目塞进错误的分类。
 */
function directoryKey(kind: GroupingCollection['kind']): CollectionKey | null {
  return keyOfCollection(kind)
}

function buildSetsFor(
  key: CollectionKey,
  groups: DirGroup[],
  extra: GroupingStoryRef[],
  input: BuildInput,
): StorySet[] {
  const meta = collectionMeta(key)
  if (meta.useCollectionGroups) {
    if (key === 'mainline') {
      // 主线：一个目录组可能横跨**两个线路图章节**（组 `06` = 第六章正篇 + 组里那 10 篇特别篇），
      // 一组一卡会把其中一整章吞掉（那张特别篇卡就是这么没的），所以按章拆卡。
      const sets = groups.flatMap((g) => splitMainlineByChapter(g, input))
      if (extra.length > 0) sets.push(...regroupByStoryFacts(key, extra, input))
      return sets
    }
    // 心链：目录树已经切好组，沿用分组与顺序（跨分类认领出来的按前缀补成新组）
    const sets = groups.map((g) => buildSet(key, g, input))
    if (extra.length > 0) sets.push(...regroupByStoryFacts(key, extra, input))
    return sets
  }
  // 其余分类：目录树只有一坨「全部」，按篇目特征重新成组
  return regroupByStoryFacts(key, [...groups.flatMap((g) => g.refs), ...extra], input)
}

/* ------------------------------------------------------------------ */
/* 按篇目特征成组                                                        */
/* ------------------------------------------------------------------ */

/** `stev_01_01` → `stev_01`（活动期次）。 */
const PREFIX_RE = /^(stev\d*_\d+)_/i
/** `stsp_01_01` → `stsp_01`（诺瓦异闻篇号）。 */
const NOVA_PREFIX_RE = /^(stsp\d*_\d+)_/i

function regroupByStoryFacts(
  key: CollectionKey,
  refs: GroupingStoryRef[],
  input: BuildInput,
): StorySet[] {
  if (key === 'cg') return groupCG(refs, input, CG_PREFIX_OWNED)
  if (key === 'cg-npc') return groupCG(refs, input, CG_PREFIX_NPC)
  if (key === 'cg-standee') return groupCG(refs, input, CG_PREFIX_DISC)
  if (key === 'nova')
    return groupByPrefix(refs, NOVA_PREFIX_RE, (id) => novaChapter(input, id), novaBanner).sort(
      (a, b) => chapterNo(a.key) - chapterNo(b.key),
    )
  if (key === 'event')
    return groupByPrefix(refs, PREFIX_RE, (id) => eventEpisode(id), (id) => eventBanner(id, input))
  if (key === 'battle-bubble') return groupBubble(refs)
  if (key === 'other') return groupOther(refs)
  // 认不出特征的分类：一篇一卡，篇名照用原始 id（索引里没有中文名，不编）���
  return refs.map((r) => ({
    key: r.id,
    title: r.title,
    items: [{ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary }],
  }))
}

/**
 * CG 分组（实测 152 篇 = 120 旅人剧情 + 8 员工手册（NPC 短篇）+ 24 秘纹故事）。
 *
 * 三种篇目共用 `cg` 目录 kind，靠 `mode`（前缀正则）拆开：
 * - `CG_PREFIX_OWNED`（`cg_`，排除 `cg_disc` / `cg_npc`）：`cg_103_01` … `cg_103_03` → 按所有者 `103`
 *   归一个故事集，档名取组内最长公共标题前缀（「寻猫记」），组内显示名保留篇名本身、
 *   只把上下中篇换成「其一/其二/其三」，副标为角色名；
 * - `CG_PREFIX_NPC`（`cg_npc`）：`cg_npc133_01` / `_02` → 按 NPC 编号 `133` 归一个故事集；
 * - `CG_PREFIX_DISC`（`cg_disc`）：`cg_disc4004` 等 24 张秘纹，一篇一卡、标题即秘纹名。
 * 所有者名字由 `contactById`（103 → 琥珀）或 `speakerNames` 还原：NPC 杂谈的说话人前缀是
 * `avg3_`（`avg3_133` → 波西亚，见 AvgCharacter.lua），旅人 CG 走 `avg1_`（`avg1_103` → 琥珀）；
 * 还原不到就用「CG 133」兜底，绝不编造名字。
 */
// 三个 CG 族前缀一律 /i：hash 还原出来的第二批脚本是「CG_npc133_02」「CG_110_01」
// 这类大写开头形态，与旧的小写 cg_npc133_01 / cg_103_01 是同一族同一位所有者，
// 大小写敏感会把同一人的篇目裂成两张卡（2026-10-28 用户实测 cg-npc 每话拆开）。
const CG_PREFIX_OWNED = /^cg_(?!disc|npc)(\d+)_/i
// NPC 档 id 是 `cg_npc133_01`：id 本身就带 npc 字样，所以 isNpc 不靠捕获组还原，
// 直接看**被匹配的 id**。mode 上加 name 标记（分组来源分类）最直白——
// groupCG 按 mode===CG_PREFIX_NPC 判 NPC 档（原来就用 mode===CG_PREFIX_DISC
// 特判立绘一族），捕获组保持纯数字编号，键仍是 cg_133。
const CG_PREFIX_NPC = /^cg_npc(\d+)_/i
const CG_PREFIX_DISC = /^cg_disc/i

function groupCG(refs: GroupingStoryRef[], input: BuildInput, mode: RegExp): StorySet[] {
  if (mode === CG_PREFIX_DISC) {
    // 秘纹故事：一张秘纹一篇，顶部横幅用该秘纹的横图（`outfit_<编号>_d`，满幅插画）。
    // 卡头已经是秘纹名，行里再重复一遍篇名（同名的秘纹各是一张图），
    // 所以行标题换成这篇秘纹故事的一句简介——与「同名不同篇补限定语」同一套做法。
    return refs.map((r) => {
      const hint = excerpt(r.summary)
      return {
        key: r.id,
        title: r.title,
        banner: secretBannerName(r.id),
        bannerFit: 'cover',
        items: [
          {
            id: r.id,
            name: hint !== '' && hint !== r.title ? hint : r.title,
            lines: r.commandCount,
            summary: r.summary,
          },
        ],
      }
    })
  }

  const owned = new Map<string, GroupingStoryRef[]>()
  const loose: GroupingStoryRef[] = []
  const order: string[] = []
  for (const r of refs) {
    const m = mode.exec(r.id)
    if (m === null) {
      loose.push(r)
      continue
    }
    const owner = m[1]
    if (!owned.has(owner)) {
      owned.set(owner, [])
      order.push(owner)
    }
    owned.get(owner)!.push(r)
  }

  const sets: StorySet[] = order.map((owner) => {
    const list = owned.get(owner)!
    list.sort((a, b) => partRank(a.title) - partRank(b.title) || a.id.localeCompare(b.id))
    const base = commonBase(list.map((r) => r.title))
    // NPC 档（cg_npc133_01）按调用入口判定：groupCG 的 mode 就是身份。
    // 之前用 `owner !== owner.replace(/^npc/,'')` 还原身份，但捕获组只有数字，
    // isNpc 恒为 false → NPC 名字查找（avg3_ 波西亚）整个失效、副标全空。
    const isNpc = mode === CG_PREFIX_NPC
    const numericId = owner
    // NPC 杂谈（cg_npcNNN）的说话人前缀是 avg3_（AvgCharacter.lua 里 avg3_133=波西亚），
    // 旅人 CG（cg_NNN）的联系人/说话人走 avg1_。注意两套编号空间是撞号的：
    // contacts/speakers 的 133=夏花（avg1_133，花令旅团联系人）与 cg_npc133 的
    // avg3_133=波西亚不是同一人，所以 NPC 档绝不查 contacts / avg1_。
    const npcName = input.speakerNames[`avg3_${numericId}`]
    const ownerName = isNpc
      ? npcName
      : (input.contactById[numericId]?.name ??
        input.speakerNames[`avg1_${numericId}`] ??
        input.speakerNames[numericId])
    const multi = list.length > 1
    const title = base !== '' ? base : (ownerName ?? `CG ${numericId}`)
    // 副标补角色名：`multi &&` 是历史条件（旅人 CG 每档多篇，单篇档全是立绘一族）。
    // 2026-10-27 用户要求 cg-npc 也标角色名——NPC 杂谈每档常只有 1 篇（cg_npc133_01），
    // 档名又是剧本标题（孤独的店员）不是角色名，副标若只给 multi 就永远没有角色名，
    // 与旅人 CG 卡（「寻猫记 / 琥珀」）观感不一致。所以只要 ownerName 已知且不与
    // 档名重复就补上；还原不到角色名时保持 undefined（不编造）。
    const subtitle =
      ownerName !== undefined && ownerName !== title && (multi || isNpc) ? ownerName : undefined
    return {
      key: `cg_${owner}`,
      title,
      subtitle,
      // 侧边竖版立绘：取组内第一篇的编号（旅人 `head_<编号><篇>_XL` / NPC `head_npc<编号><篇>_XL`）
      portrait: portraitAssetName(list[0].id),
      items: list.map((r) => ({
        id: r.id,
        name: partName(r.title),
        lines: r.commandCount,
        summary: r.summary,
      })),
    }
  })

  // 剩下的（万一有没归类的）一篇一卡，绝不吞篇
  for (const r of loose) {
    sets.push({
      key: r.id,
      title: r.title,
      items: [{ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary }],
    })
  }
  return sets
}

/**
 * 「其它」分类：目录树和 id 前缀都认不出来的篇目；没有篇目时它就不会出现在分类条里。
 *
 * 单开一类的理由（而不是硬塞进某个已有分类）：数据包升级后可能出现新前缀、或目录树漏条目，
 * 这类内容没有任何分组依据，塞进主线 / 活动会污染那些分类的统计与顺序。
 * 这里一篇一卡、原样显示标题——**不猜名字**（README 硬约束：视觉还原优先，不发明内容）。
 */
function groupOther(refs: GroupingStoryRef[]): StorySet[] {
  const commissions = refs.filter((r) => /^dp_/i.test(r.id))
  const rest = refs.filter((r) => !/^dp_/i.test(r.id))
  const sets: StorySet[] = []
  // 单人 / 多人委托合并成一张「委托」卡：两边都是 `dp_*`、标题都是原始 id，
  // 拆成两页只是把 19 条短委托摊在两个标签下，看的人还得来回切。
  if (commissions.length > 0) {
    sets.push({
      key: 'commission',
      title: '委托',
      subtitle: '单人 · 多人',
      // 行名就是原始 id：`dp_single114` 的尾号是角色编号，不是「第几话」，
      // 拼成「第 114 话」反而误导；单人 / 多人从 id 前缀就能看出来。
      items: [...commissions]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((r) => ({ id: r.id, name: r.id, lines: r.commandCount, summary: r.summary })),
    })
  }
  sets.push(
    ...rest
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((r) => ({
        key: r.id,
        title: r.title,
        items: [{ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary }],
      })),
  )
  return sets
}

/** 中文数字（第零…第九）→ 数值；章名兜底与战斗气泡卡名共用这一张。 */
const CN_DIGITS: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}

/** `bbm06_bt01` / `BBm06_BT01` → 章节号 6；`bbm_dorm*` 不是章节篇目。 */
const BBM_CHAPTER_RE = /^bbm(\d+)_/i
/** `bbm_dorm*` 三篇是宿舍（魔王之塔）的气泡，不属任何章节。 */
const BBM_DORM_RE = /^bbm_dorm/i
/** `BBm10001_BT0x` 与主线 `STm10001_*` 同属「特别篇」，按章号拼会变成「第10001章」。 */
const BBM_SPECIAL = 10001

/** 章号 → 中文数字（复用下面的 `CN_DIGITS` 反查表，避免两张表各说一套）。 */
const CN_DIGIT_BY_NUM = Object.entries(CN_DIGITS).reduce<Record<number, string>>((m, [ch, n]) => {
  m[n] = ch
  return m
}, {})

/** 战斗气泡卡名：第 0 章叫「序章」，其余「第N章」，特别篇（10001）单独叫「特别篇」。 */
function bubbleChapterTitle(chapter: number): string {
  if (chapter === BBM_SPECIAL) return '特别篇'
  if (chapter === 0) return PROLOGUE_TITLE
  const cn = CN_DIGIT_BY_NUM[chapter]
  return cn !== undefined ? `第${cn}章` : `第 ${chapter} 章`
}

/**
 * 战斗气泡（实测 37 篇）：按**章节**合并卡片——气泡是战斗里的喊话，同一章的零散几篇
 * 单独成卡既占地方又看不出归属。`bbm_dorm*` 三篇（宿舍三处）不属章节，单开一张「魔王之塔」。
 * 行名去掉章节前缀（`BBm06_BT01` → `BT01`），卡头已经写明是哪一章。
 */
function groupBubble(refs: GroupingStoryRef[]): StorySet[] {
  const byChapter = new Map<number, GroupingStoryRef[]>()
  const dorm: GroupingStoryRef[] = []
  const loose: GroupingStoryRef[] = []
  for (const r of refs) {
    if (BBM_DORM_RE.test(r.id)) {
      dorm.push(r)
      continue
    }
    const m = BBM_CHAPTER_RE.exec(r.id)
    if (m === null) {
      loose.push(r)
      continue
    }
    const chapter = Number(m[1])
    const list = byChapter.get(chapter) ?? []
    list.push(r)
    byChapter.set(chapter, list)
  }
  // 行名照抄原文（`BBm06_BT01`），不剥前缀、不改大小写：气泡篇目没有中文名，
  // 解析出来的 `BT01` / `01` 反而是我们替它「改写」过的名字。
  const rowsOf = (list: GroupingStoryRef[]) =>
    [...list]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((r) => ({ id: r.id, name: r.id, lines: r.commandCount, summary: r.summary }))
  const sets: StorySet[] = [...byChapter.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([chapter, list]) => ({
      key: `bbm_${chapter}`,
      title: bubbleChapterTitle(chapter),
      items: rowsOf(list),
    }))
  if (dorm.length > 0) {
    sets.push({ key: 'bbm_dorm', title: '魔王之塔', items: rowsOf(dorm) })
  }
  sets.push(
    ...loose
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((r) => ({
        key: r.id,
        title: r.title,
        items: [{ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary }],
      })),
  )
  return sets
}

/** 一组标题的最长公共前缀（剥上下中篇后缀后再比）；太短（<2 字）判无意义返回空。 */
function commonBase(titles: string[]): string {
  const bases = titles.map(baseTitle)
  if (bases.length === 0) return ''
  let prefix = bases[0]
  for (const b of bases.slice(1)) {
    let i = 0
    while (i < prefix.length && i < b.length && prefix[i] === b[i]) i += 1
    prefix = prefix.slice(0, i)
    if (prefix === '') break
  }
  const p = prefix.trim()
  return p.length >= 2 ? p : ''
}

/** 诺瓦异闻：`stsp_01` 的章名。`StorySetChapter.1001` ↔ `stsp_01`。 */
function novaChapter(input: BuildInput, groupKey: string): { title?: string; subtitle?: string } | undefined {
  const m = /^stsp_(\d+)$/i.exec(groupKey)
  if (m === null) return undefined
  return input.novaChapterById?.[`StorySetChapter.${1000 + Number(m[1])}`]
}

/** 诺瓦异闻章横幅（卡面选章图，游戏「诺瓦异闻」选章界面同款素材）：`stsp_01` → `banner_StorySet_01`。 */
function novaBanner(groupKey: string): string | undefined {
  const m = /^stsp_(\d+)$/i.exec(groupKey)
  return m !== null ? `banner_StorySet_${m[1]}` : undefined
}

/** 组键里的章节号（`stsp_07` → 7），无数字返回 0（排序时沉底）。 */
function chapterNo(key: string): number {
  const m = /(\d+)/.exec(key)
  return m !== null ? Number(m[1]) : 0
}

/** 活动期次号（`stev_03` → 第 3 期），只在编号组显示。 */
function eventEpisode(groupKey: string): { title?: string; subtitle?: string } | undefined {
  if (!/^stev\d*_\d+$/i.test(groupKey)) return undefined
  const tail = /\d+$/.exec(groupKey)
  return tail !== null ? { subtitle: `第 ${Number(tail[0])} 期` } : undefined
}

/**
 * 活动期次卡面图（游戏内活动复盘横幅 `Icon/ActivityReview/ep_event_<主题id>_banner`）。
 *
 * 素材名**不在前端写死**：期次号与活动主题 id 没有推导关系（第 1 期 11100、第 2 期 20101、
 * 第 3 期又回到 10104），对照表由数据管线从游戏的 `ActivityStory` / `ActivityStoryChapter`
 * 两张表读出，随包分发（`catalog/activity-themes.json`），这里只按期次号查表。
 */
function eventBanner(groupKey: string, input: BuildInput): string | undefined {
  const m = /^stev\d*_(\d+)$/i.exec(groupKey)
  if (m === null) return undefined
  return input.activityThemeByPeriod?.[Number(m[1])]?.banner
}

/** 按 `PREFIX_RE` 提出的组前缀归组；无前缀的各自成组。`bannerOf` 可选：给整组补卡面横幅。 */
function groupByPrefix(
  refs: GroupingStoryRef[],
  re: RegExp,
  naming: (key: string) => { title?: string; subtitle?: string } | undefined,
  bannerOf?: (key: string) => string | undefined,
): StorySet[] {
  const order: string[] = []
  const groups = new Map<string, GroupingStoryRef[]>()
  for (const r of refs) {
    const m = re.exec(r.id)
    const k = m?.[1] ?? r.id
    if (!groups.has(k)) {
      groups.set(k, [])
      order.push(k)
    }
    groups.get(k)!.push(r)
  }
  return order.map((k) => {
    const list = groups.get(k)!
    list.sort((a, b) => a.id.localeCompare(b.id))
    const named = naming(k)
    const banner = bannerOf?.(k)
    return {
      key: k,
      title: named?.title ?? list[0].title,
      subtitle: named?.subtitle,
      ...(banner !== undefined ? { banner } : {}),
      items: list.map((r) => ({ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary })),
    }
  })
}

/* ------------------------------------------------------------------ */
/* 单组构造（主线 / 心链：沿用目录分组）                                 */
/* ------------------------------------------------------------------ */

function buildSet(key: CollectionKey, group: DirGroup, input: BuildInput): StorySet {
  if (key === 'heartlink') return heartlinkSet(group, input)
  if (key === 'mainline') return mainlineSet(group, input)
  return {
    key: group.id,
    title: group.title,
    items: group.refs.map((r) => ({ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary })),
  }
}

/** 心链：档名 = 联系人名 ＞ 说话人名 ＞ 编号；副标 = 联系人签名。 */
function heartlinkSet(group: DirGroup, input: BuildInput): StorySet {
  const first = group.refs[0]
  const ownerId = first.ownerId ?? first.contactId ?? group.id
  const contact = input.contactById[ownerId]
  const title = contact?.name ?? input.speakerNames[`avg1_${ownerId}`] ?? ownerId
  return {
    key: ownerId,
    title,
    subtitle: contact?.signature,
    items: group.refs.map((r) => ({
      id: r.id,
      name: stripOwner(r.title, [title, ownerId]) || r.title,
      lines: r.commandCount,
      summary: r.summary,
    })),
  }
}

/**
 * 剥掉篇名前的所有者前缀：`琥珀 · 第01话` → `第01话`，`116 · 第01话` → `第01话`。
 *
 * 前缀不一定是名字：没有联系人名（`contacts.json` 只有 28 位，`speakers.json` 有 586 位）时，
 * 数据包里的标题前缀写的就是**原始编号**（`116 · 第01话`，见 `stories/index.json`）。
 * 所以名字和编号都要试，否则这一类记录会原样露出内部 id。
 */
function stripOwner(title: string, prefixes: Array<string | undefined>): string {
  const t = title.trim()
  for (const p of prefixes) {
    if (p === undefined || p === '') continue
    if (t.startsWith(p)) {
      const rest = t.slice(p.length).replace(/^[\s·・]+/, '')
      if (rest !== '') return rest
    }
  }
  return t
}

/**
 * 主线：目录组 id 是章号（`00`…`09`），章名 / 副题 / 章节竖版海报都取自**线路图的一章**；组与章节按**篇目 id** 对应，不拿组号当章号算（线路图把插在中间的特别篇也算一章，`07` 之后组号与 chapter 号差一位）。
 * 没有线路图时退到 `StoryChapter` 文本表（按章名里的中文数字反查），再拿不到写「第 N 章」。
 */
function mainlineSet(group: DirGroup, input: BuildInput): StorySet {
  return mainlineSetOf(group, group.refs, input)
}

/** 同 `mainlineSet`，但只针对给定的一批篇目（拆卡后剩下没认到章的那部分用）。 */
function mainlineSetOf(group: DirGroup, refs: GroupingStoryRef[], input: BuildInput): StorySet {
  const chapter = joinMainlineChapter(refs, input.mainlineChapterByStoryId)
  const chap = chapter !== undefined ? undefined : chapterByGroupNumber(input.chapterById, group.id)
  // 非章号组（`sp` 特殊篇）：旧数据是主线特殊篇章，标题不能再用「主线剧情」——
  // 卡头本身就有分类名，同词拼接只会出现「主线剧情-主线剧情」这种无信息标题
  // （2026-10-27 用户指出的就是它）。特殊篇之间没有公共章名，直接用「特殊篇」。
  const spTitle = '特殊篇'
  return {
    key: group.id,
    title: chapter?.label ?? chap?.title ?? (/^\d+$/.test(group.id) ? fallbackChapterTitle(group.id) : spTitle),
    subtitle: chapter?.name ?? chap?.subtitle,
    era: chapter?.era ?? chap?.era,
    banner: chapter?.banner,
    stageImage: chapter?.image,
    items: refs.map((r) => ({ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary })),
  }
}

/**
 * 主线卡 = **线路图的一章**；目录组横跨多章时拆成多张卡（组 `06` = 第六章正篇 19 篇 + 组里那 10 篇特别篇，在线路图里是两章，一组一卡会把特别篇整章吞掉）。
 * 组内每篇各自认章，认不出的按 id 前缀族回退到同族章；一章一张卡，只有一章时维持原样。
 */
function splitMainlineByChapter(group: DirGroup, input: BuildInput): StorySet[] {
  const table = input.mainlineChapterByStoryId
  if (table === undefined) return [mainlineSet(group, input)]

  const buckets = new Map<number, { ref: MainlineChapterRef; refs: GroupingStoryRef[] }>()
  const loose: GroupingStoryRef[] = []
  for (const r of group.refs) {
    const ch = table[r.id.toLowerCase()]
    if (ch === undefined) {
      loose.push(r)
      continue
    }
    const b = buckets.get(ch.chapter)
    if (b === undefined) buckets.set(ch.chapter, { ref: ch, refs: [r] })
    else b.refs.push(r)
  }
  // 只有一章（或一章都没认到）：走老路，一张卡 = 一个目录组
  if (buckets.size <= 1) return [mainlineSet(group, input)]

  // 认不出章的篇目：按 id 前缀族回退到同族的章（`stm06_05_a` → `stm06` 那一章）
  const chapterOfPrefix = new Map<string, number>()
  for (const [no, b] of buckets) {
    for (const r of b.refs) {
      const p = storyPrefix(r.id)
      if (p !== null && !chapterOfPrefix.has(p)) chapterOfPrefix.set(p, no)
    }
  }
  const leftovers: GroupingStoryRef[] = []
  for (const r of loose) {
    const p = storyPrefix(r.id)
    const no = p !== null ? chapterOfPrefix.get(p) : undefined
    if (no === undefined) leftovers.push(r)
    else buckets.get(no)!.refs.push(r)
  }

  const sets = [...buckets.values()]
    .sort((a, b) => a.ref.chapter - b.ref.chapter)
    .map((b) => mainlineChapterSet(group, b.ref, b.refs))
  if (leftovers.length > 0) sets.push(mainlineSetOf(group, leftovers, input))
  return sets
}

/** 一章一卡：卡头（章名 / 副题）、竖版海报、卡面横幅都取那一章的。 */
function mainlineChapterSet(
  group: DirGroup,
  chapter: MainlineChapterRef,
  refs: GroupingStoryRef[],
): StorySet {
  return {
    key: `${group.id}#${chapter.chapter}`,
    // 章名用数据里的原文（线路图 `label`），不自己加编号：chapter 7 的 label 就是「特别篇」，
    // 副题「谜影的序曲」已经能区分，硬凑一个「6.5」属于自造
    title: chapter.label,
    subtitle: chapter.name,
    era: chapter.era,
    banner: chapter.banner,
    stageImage: chapter.image,
    items: refs.map((r) => ({ id: r.id, name: r.title, lines: r.commandCount, summary: r.summary })),
  }
}

/** 篇目 id 的「族」前缀：`STm06x5_01` → `stm06x5`，`stm06_05_a` → `stm06`。 */
function storyPrefix(id: string): string | null {
  const m = /^([a-z]+\d+(?:x\d+)?)/i.exec(id)
  return m !== null ? m[1].toLowerCase() : null
}

/**
 * 一组篇目归属哪一章：组内每篇在表里查一次，命中就给它所属的章投票，票数最多的章胜出。
 * 平票取章号小的（正章优先于特别篇）。
 */
function joinMainlineChapter(
  refs: GroupingStoryRef[],
  chapterByStoryId: Record<string, MainlineChapterRef> | undefined,
): MainlineChapterRef | undefined {
  if (chapterByStoryId === undefined) return undefined
  const votes = new Map<number, { ref: MainlineChapterRef; n: number }>()
  for (const r of refs) {
    const ch = chapterByStoryId[r.id.toLowerCase()]
    if (ch === undefined) continue
    const cur = votes.get(ch.chapter)
    if (cur === undefined) votes.set(ch.chapter, { ref: ch, n: 1 })
    else cur.n += 1
  }
  if (votes.size === 0) return undefined
  let best = votes.values().next().value as { ref: MainlineChapterRef; n: number }
  for (const v of votes.values()) {
    if (v.n > best.n || (v.n === best.n && v.ref.chapter < best.ref.chapter)) best = v
  }
  return best.ref
}

/**
 * 没有线路图时的章名兜底：按**章名里的中文数字**反查 `StoryChapter` 表；不能拿目录组号直接当表编号（`StoryChapter` 的编号把插在中间的特别篇也算一章，组 `07`（第七章）在表里是 `StoryChapter.8`）。
 */
function chapterByGroupNumber(
  chapterById: Record<string, { title?: string; subtitle?: string; era?: string }>,
  groupId: string,
): { title?: string; subtitle?: string; era?: string } | undefined {
  if (!/^\d+$/.test(groupId)) return undefined
  const n = Number(groupId)
  for (const v of Object.values(chapterById)) {
    const m = v.title !== undefined ? /^第([零一二三四五六七八九])章$/.exec(v.title) : null
    if (m !== null && CN_DIGITS[m[1]] === n) return v
  }
  return undefined
}

/** 第 0 章在游戏里是「序章」这一册，不叫「第零章」（`StoryChapter` 文本表里也没有 0 号）。 */
const PROLOGUE_TITLE = '序章'

/** 连文本表都没有时的最后兜底章名（`00` → `序章`，`01` → `第 1 章`）。 */
function fallbackChapterTitle(groupId: string): string {
  const n = Number(groupId)
  return n === 0 ? PROLOGUE_TITLE : `第 ${n} 章`
}

/**
 * 同一张卡里重名的篇目：用摘要首句把行区分开。
 *
 * 数据里确实有同名不同篇的正文 —— 例如主线 `stm00_01` / `stm00_02` 都叫「最初的起点」，
 * 但 `SetIntro` 的 episode id 是 `ep_mainline_001` / `_002`，简介也完全不同
 * （一个讲许愿箱里睡着的人，一个是空白旅团爬另一座塔）。列表里两行一模一样，
 * 用户没法选，所以给**后者**补一句摘要限定，不动第一行的原文。
 * 没有摘要可用时退一步补篇目序号（`01` / `02`），绝不编造名字。
 */
function disambiguate(set: StorySet): StorySet {
  const seen = new Map<string, number>()
  let dup = false
  for (const it of set.items) {
    const n = (seen.get(it.name) ?? 0) + 1
    seen.set(it.name, n)
    if (n > 1) dup = true
  }
  if (!dup) return set

  const counts = new Map<string, number>()
  return {
    ...set,
    items: set.items.map((it) => {
      const n = (counts.get(it.name) ?? 0) + 1
      counts.set(it.name, n)
      if (n === 1) return it
      const hint = excerpt(it.summary)
      return { ...it, name: hint !== '' ? `${it.name} · ${hint}` : `${it.name} · ${seq(it.id)}` }
    }),
  }
}

/**
 * 给一张卡里每个篇目补 hover 预览图名（认不出前缀的篇目保持原样，不写 `preview` 键）。
 *
 * 放在 `buildAllGroups` 的统一出口而不是各个 `buildSet*` 里：预览图只跟篇目有关，
 * 与「这组是按章节、按所有者还是按活动期分出来的」无关，散在各处就得写十几遍。
 *
 * 活动篇目的逐篇图不走 id 推导——它来自数据包的逐篇图对照（游戏内 `ActivityStory` 表，
 * 编号与篇号并不一一对应，中间隔着战斗气泡条目），查不到就退回 id 推导的结果。
 */
function withPreview(set: StorySet, input: BuildInput): StorySet {
  return {
    ...set,
    items: set.items.map((it) => {
      const fromData = input.activityImageByStoryId?.[it.id.toLowerCase()]
      const name = fromData ?? previewAssetName(it.id)
      return name !== null ? { ...it, preview: name } : it
    }),
  }
}

/** 摘要首句（去掉换行，最多 12 字），用于同名篇目的限定语。 */
function excerpt(summary: string | undefined): string {
  if (summary === undefined) return ''
  const s = summary.replace(/\s+/g, ' ').trim()
  if (s === '') return ''
  const first = s.split(/[。！？!?]/)[0]?.trim() ?? s
  const body = first !== '' ? first : s
  return body.length > 12 ? `${body.slice(0, 12)}…` : body
}

/** 篇目 id 尾号（`stm00_02` → `02`），作最后的同名区分手段。 */
function seq(id: string): string {
  const m = /(\d+)$/.exec(id)
  return m !== null ? m[1] : id
}
