/**
 * 分类元数据 —— 剧情分类的「人话名 / 主题色」单一真源。
 *
 * 数据包里的 `Collection.title` 是原始代号（`cg` / `character` / `event` …），
 * 直接上屏就是「cgcg · 152 篇」这种叠字。归类逻辑与展示文案都从这里取，
 * 不散落在页面里各写一份（见 docs/ui-spec.md §12.14）。
 *
 * ⚠️ 这里的 `key` 是**稳定标识**，与数据包的 `CollectionKind` / `StoryCategory` 不是一对一：
 * - `cg` 目录里混着三种篇目：`cg_<角色>_<序号>` 是**旅人剧情**（`cg`，
 *   游戏里叫「旅人剧情」——`AffinityUpReward.<角色>.1` 的原文），
 *   `cg_npc<编号>_<序号>` 是 **NPC 向短篇**（`cg-npc`，游戏里属「员工手册」一册，
 *   条目名是「档案 / 简历摘录」），
 *   `cg_disc<N>` 是**秘纹故事**（`cg-standee`，游戏内 `UIText.Disc_Appendix_Stroy` = 秘纹故事，
 *   一张秘纹配一段附文）——三种性质不同，各拆一页；
 * - `commission` 目录同样混着两种：`dp_single<编号>`（`commission-single`）与
 *   `dp_multi<编号>`（`commission-multi`），后者是多角色合演的委托，拆开更清楚；
 * - 「诺瓦异闻」在数据包目录树里被并进主线（组 id `sp`，`StoryCategory = 'special'`），
 *   但它和主线是两套系统（`StorySetChapter` / `StorySetSection` 表 vs 主线章节表），
 *   所以合集页单开一页，主线页只收 `stm*`；
 * - 「心链」篇目 id 是 `pm<N>_<序号>`（`StoryCategory = 'character'`）。
 * 新增分类只改本文件 + `docs/ui-spec.md §12.14` 的对照表。
 */
import type { CollectionKind } from '@/core/data/types'

export type CollectionKey =
  | 'mainline'
  | 'nova'
  | 'heartlink'
  | 'cg'
  | 'cg-npc'
  | 'cg-standee'
  | 'event'
  | 'commission'
  | 'commission-single'
  | 'commission-multi'
  | 'battle-bubble'
  | 'other'

export interface CollectionMeta {
  key: CollectionKey
  /** 面包屑 / 卡片角标用的中文名（游戏内原文，见 text/zh-CN/topbar.json） */
  label: string
  /** 列表页标题下的一句话（留空则整行不渲染） */
  tagline: string
  /** 卡片左侧家族色条与计数徽章的色 */
  tone: string
  /** 卡片头色条用的十六进制（Tailwind 任意值不支持动态类名，色条走内联 style） */
  color: string
  /**
   * 深一档的家族色，专门给**色带底**用——保证白字 ≥4.5:1。
   *
   * `color` 是招牌色，青色 / 粉色 / 绿色在白底上当文字色很清爽，但当作整条色带的底色时
   * 白字对比只有 1.9–2.8:1（实测），小字完全糊掉。所以色带底换成这里更深的同色，
   * `color` 仍用于圆点、徽章描边这些不需要白字落其上的地方。
   * 取色方式：在保持色相的前提下把 HSL 亮度压到 ~42%，逐个核对过对比度（见 ui-spec §12.14）。
   */
  colorInk: string
  /** 「组」这个单位叫什么：章 / 位旅人 / 个故事集 / 期 … */
  groupNoun: string
  /** 与数据包目录树 `Collection.kind` 的映射 */
  collectionKinds: readonly CollectionKind[]
  /** 直接用数据包目录分组（该分类的 groups 已经是正确的组） */
  useCollectionGroups: boolean
  /**
   * 篇目 id 前缀：目录树粒度比本分类粗时（如 CG 目录里混着立绘），按前缀把篇目认领过来。
   * 支持正则（`/.../`）以便表达「排除某些前缀」，例如 `cg_` 要排除 `cg_disc` / `cg_npc`。
   */
  idPrefix?: readonly (string | RegExp)[]
}

export const COLLECTION_META: readonly CollectionMeta[] = [
  {
    key: 'mainline',
    label: '主线剧情',
    tagline: '',
    tone: 'bg-ss-primary',
    color: '#3f6fd6',
    colorInk: '#2652b1',
    groupNoun: '章',
    collectionKinds: ['mainline', 'prologue'],
    useCollectionGroups: true,
    // 目录树把诺瓦异闻（stsp*）塞在主线最后一组 sp 里，这里只认领主线自己的 stm*
    idPrefix: ['stm'],
  },
  {
    key: 'event',
    label: '活动剧情',
    tagline: '',
    tone: 'bg-ss-cyan',
    color: '#2bb8d8',
    colorInk: '#1b7c92',
    groupNoun: '期',
    collectionKinds: ['activity', 'event'],
    useCollectionGroups: false,
  },
  {
    key: 'nova',
    label: '诺瓦异闻',
    tagline: '',
    tone: 'bg-violet-400',
    color: '#8b7ce0',
    colorInk: '#3d29ad',
    groupNoun: '篇',
    // 目录树把它并进主线（组 `sp`），靠 `idPrefix` 从主线目录里认领 `stsp*`
    collectionKinds: ['mainline'],
    useCollectionGroups: false,
    idPrefix: ['stsp'],
  },
  {
    key: 'heartlink',
    label: '心链',
    tagline: '',
    tone: 'bg-ss-pink',
    color: '#f26d9d',
    colorInk: '#c51252',
    groupNoun: '位旅人',
    collectionKinds: ['character'],
    useCollectionGroups: true,
    idPrefix: ['pm'],
  },
  {
    key: 'cg',
    label: '旅人剧情',
    tagline: '',
    tone: 'bg-ss-cyan-deep',
    color: '#14a9c9',
    colorInk: '#0e7f9c',
    groupNoun: '个故事集',
    // 与 `cg-npc` / `cg-standee` 共用 `cg` 目录 kind：`cg_npc*` 由 cg-npc 认领、`cg_disc*` 由 cg-standee 认领，
    // 本分类只收 `cg_<角色>_<序号>`（旅人剧情）。
    collectionKinds: ['cg'],
    useCollectionGroups: false,
    // `cg_<角色>_<序号>`，但要排除 `cg_npc*` 与 `cg_disc*`（它们另有分类）
    idPrefix: [/^cg_(?!npc|disc)\d+_/],
  },
  {
    key: 'cg-npc',
    label: '员工手册',
    tagline: '',
    tone: 'bg-ss-cyan-deep',
    color: '#0f9db8',
    colorInk: '#0a6b7f',
    groupNoun: '位角色',
    // `cg_npc<编号>_<序号>`：NPC 向的 CG 短篇，按 NPC 编号成组（133 / 172 / 173 / 174）
    collectionKinds: ['cg'],
    useCollectionGroups: false,
    idPrefix: ['cg_npc'],
  },
  {
    key: 'cg-standee',
    label: '秘纹故事',
    tagline: '',
    tone: 'bg-ss-cyan',
    color: '#27cfe2',
    colorInk: '#0b7189',
    groupNoun: '个秘纹',
    // 与 `cg` 共用一个目录 kind：靠 `idPrefix` 把 `cg_disc*` 从 CG 目录里认领出来
    collectionKinds: ['cg'],
    useCollectionGroups: false,
    idPrefix: ['cg_disc'],
  },
  {
    key: 'commission',
    label: '委托对话',
    tagline: '',
    tone: 'bg-emerald-500',
    color: '#10b981',
    colorInk: '#087f66',
    groupNoun: '条委托',
    // 与 `commission-single` / `commission-multi` 共用 `commission` 目录 kind：本分类收
    // `dp_misc*` 这类两边都不属于的委托（当前数据中为 0 篇，故不声明 idPrefix）。
    collectionKinds: ['commission'],
    useCollectionGroups: false,
  },
  {
    key: 'commission-single',
    label: '单人委托',
    tagline: '',
    tone: 'bg-emerald-500',
    color: '#16b981',
    colorInk: '#077a63',
    groupNoun: '条',
    // `dp_single<编号>`：单人委托，一篇一卡（标题多为原始 id，照用不编）
    collectionKinds: ['commission'],
    useCollectionGroups: false,
    idPrefix: ['dp_single'],
  },
  {
    key: 'commission-multi',
    label: '多人委托',
    tagline: '',
    tone: 'bg-emerald-500',
    color: '#059669',
    colorInk: '#046b4f',
    groupNoun: '条',
    // `dp_multi<编号>`：多人委托，一篇一卡
    collectionKinds: ['commission'],
    useCollectionGroups: false,
    idPrefix: ['dp_multi'],
  },
  {
    key: 'battle-bubble',
    label: '战斗气泡',
    tagline: '',
    tone: 'bg-ss-danger',
    color: '#e05666',
    colorInk: '#b52132',
    groupNoun: '章节',
    collectionKinds: ['battle-bubble'],
    useCollectionGroups: false,
  },
  {
    key: 'other',
    label: '其它',
    tagline: '',
    // 中性灰：这一类的意义是「收容未归类内容」，不该抢分类色
    tone: 'bg-ss-ink-soft',
    color: '#5f7bb8',
    colorInk: '#33477f',
    groupNoun: '条',
    // 故意留空、也不声明 idPrefix：`buildAllGroups` 把「目录树和前缀都认不出来」的篇目落到这里
    collectionKinds: [],
    useCollectionGroups: false,
  },
]

const META_BY_KEY = new Map<CollectionKey, CollectionMeta>(COLLECTION_META.map((m) => [m.key, m]))

export function collectionMeta(key: CollectionKey): CollectionMeta {
  const meta = META_BY_KEY.get(key)
  if (meta === undefined) throw new Error('未登记的分类：' + String(key))
  return meta
}

export function isCollectionKey(v: string): v is CollectionKey {
  return META_BY_KEY.has(v as CollectionKey)
}

/**
 * 数据包目录树分类 → 展示分类键。
 * 目录树的 `kind` 优先（它决定排序与分组来源）；未登记的 kind（如 `sidestory` / `npc-bond`）
 * 返回 null，由调用方跳过——不猜、不硬塞进别的分类。
 */
export function keyOfCollection(kind: CollectionKind): CollectionKey | null {
  for (const m of COLLECTION_META) if (m.collectionKinds.includes(kind)) return m.key
  return null
}

/**
 * 篇目 id 是否属于该分类（只有声明了 `idPrefix` 的分类做前缀判定）。
 *
 * ⚠️ 没有 `idPrefix` 的分类**什么都不认领**（返回 false），而不是「全认」：
 * 「其它」这类兜底分类没有 `idPrefix`，若按「未声明 = 全认」处理，它会把每一篇都抢走，
 * 其它分类全变空。真正的兜底在 `buildAllGroups` 里显式做（认不出来的才落 `other`）。
 */
export function claimsStory(meta: CollectionMeta, id: string): boolean {
  if (meta.idPrefix === undefined) return false
  // 游戏包里同一前缀有两种大小写形态（新版 hash 还原出的剧本是 `STsp_07_01`，
  // 命名目录里是 `stsp_01_01`；`cg`/`stm` 同理），前缀判定必须大小写不敏感，
  // 否则大写形态的篇目认领失败、错留进主线目录组（2026-10-27「主线剧情-主线
  // 剧情」卡的根因：37 篇 STsp 留在 sp 组，回退出无意义的「主线剧情」标题）。
  const lower = id.toLowerCase()
  // 正则前缀也要对小写串判定：游戏里 `CG_*` 与 `cg_*` 两种形态并存（hash 还原出的剧本是大写），
  // 用原串判定会让大写形态认领失败、退回目录分组（见 preview-assets 的同类问题）。
  return meta.idPrefix.some((p) =>
    typeof p === 'string' ? lower.startsWith(p.toLowerCase()) : p.test(lower),
  )
}
