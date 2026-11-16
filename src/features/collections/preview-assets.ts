/**
 * 篇目预览图映射（ennead 素材 friendlyName）。
 *
 * 只覆盖**已验证**的三族，其余一律返回 `null`（不渲染预览，也不去猜 URL）：
 *
 * | 篇目 id        | 素材名                     | 例                      |
 * | -------------- | -------------------------- | ----------------------- |
 * | `cg_{owner}_{n}` | `ep_character_{owner}{nn}` | `cg_103_01` → `ep_character_10301` |
 * | `stsp_{set}_{n}` | `banner_StorySet_{set}`    | `stsp_11_02` → `banner_StorySet_11` |
 * | `cg_disc{id}`    | `outfit_{id}_d`            | `cg_disc4004` → `outfit_4004_d` |
 *
 * `cg_npc{owner}_{n}`（NPC 所有者）同属 `cg_{owner}_{n}` 一族，但**不做预览**：
 * ennead 素材库没有 NPC 剧情 CG（`ep_npc_*`/`npc_2d_*` 等候选名全部 404，2026-10-28 实测）；
 * 编号还会撞车——`ep_character_13301/13302` 属于旅人夏花（角色编号 133，`cg_133`「风中密语」），
 * 给 `cg_npc133`（NPC 波西亚）用会显示夏花的图。宁可无预览，不放错图。
 *
 * 三族都按**篇目 id 推导**、不读正文：卡片墙是纯函数分组（`story-groups.ts`），
 * 预览图也不该为了一次 hover 去打开篇目。
 *
 * ⚠️ 篇目 id 的大小写：游戏里同一族 CG 有两种写法（命名目录里的 `cg_103_01`，
 * hash 还原出的新版剧本是 `CG_110_01`），**68 篇大写形态此前全部没有预览图**——
 * 前缀正则曾是大小写敏感的，`/^cg_/` 匹配不上 `CG_`。这里统一先转小写再匹配。
 *
 * **活动剧情不在本模块**：活动篇目的逐篇插图与期次卡面图都来自数据包的对照表
 * （`catalog/activity-themes.json`，由游戏内 `ActivityStory` / `ActivityStoryChapter` 两张表读出，
 * 期次号与活动主题 id 没有推导关系，写死不了），由分组结果里的 `banner` 字段与
 * `BuildInput.activityImageByStoryId` 带下来，不走 id 推导。
 *
 * 主线章节卡（`MainlinePage` 里的 `StoryCard`）另有一套：素材名来自
 * `storychapter.bytes f8 → chapter_stage_XX`，由 `ChapterInfo.image` 携带，
 * 与本模块无关。
 */

const CG_CHARACTER_RE = /^cg_(\d+)_(\d+)$/
const CG_NPC_PART_RE = /^cg_npc(\d+)_(\d+)$/
const CG_DISC_RE = /^cg_disc(\d+)$/
const CG_NPC_RE = /^cg_npc(\d+)_(\d+)$/
const CG_STANDEE_RE = /^cg_disc(\d+)$/
const NOVA_SET_RE = /^stsp_(\d+)_\d+$/

/**
 * 侧边竖版立绘：旅人剧情卡与员工手册卡各用一张人物立绘当侧海报。
 *
 * - 旅人：`cg_133_01` → `head_13301_XL`（290×372 半身立绘），**按栏宽铺满**、不裁切；
 * - 员工手册：`cg_npc133_01` → `head_npc13301_TJ`（322×787 全身立绘）。
 *
 * TJ 是员工手册原本用的那一档：**竖长条**，塞进侧栏会把整条都拉出来，
 * 所以渲染时只取中段（见 `CollectionCards` 的 `PortraitPoster`）。
 *
 * 用**组内第一篇**的编号取图：同一位角色的三篇共用第一篇的立绘。
 * NPC 的 `_02` 没有单独素材（`head_npc*02_TJ` 全 404），所以一律取第一篇那张。
 */
export function portraitAssetName(storyId: string): string | undefined {
  const id = storyId.toLowerCase()
  const npc = CG_NPC_PART_RE.exec(id)
  if (npc !== null) return `head_npc${npc[1]}${npc[2]}_TJ`
  const cg = CG_CHARACTER_RE.exec(id)
  if (cg !== null) return `head_${cg[1]}${cg[2]}_XL`
  return undefined
}

/**
 * 秘纹横图（`outfit_*_d`，502×222）：秘纹故事卡顶部的横幅。
 * 与 `banner_StorySet_*`（带硬边框的卡面）不同，这张是满幅插画，铺开时不能按卡面裁法裁。
 */
export function secretBannerName(storyId: string): string | undefined {
  const m = CG_DISC_RE.exec(storyId.toLowerCase())
  if (m === null) return undefined
  return `outfit_${m[1]}_d`
}

/** 篇目 id → ennead 素材 friendlyName；不认识的前缀返回 `null`。 */
export function previewAssetName(storyId: string): string | null {
  // 前缀匹配大小写不敏感：游戏里 CG 篇目有 `cg_*` 与 `CG_*` 两种形态（见文件头说明）
  const id = storyId.toLowerCase()
  const cg = CG_CHARACTER_RE.exec(id)
  if (cg !== null) {
    const [, owner, part] = cg
    // 同一位旅人的第 n 张 CG：所有者 id 直接拼两位序号（cg_103_01 → ep_character_10301）
    return `ep_character_${owner}${part}`
  }

  const npc = CG_NPC_RE.exec(id)
  if (npc !== null) {
    // NPC 剧情 CG 素材不在 ennead（候选名全 404）；旅人同号素材是另一个角色（133=夏花），不能借用。
    return null
  }

  const standee = CG_STANDEE_RE.exec(id)
  if (standee !== null) return `outfit_${standee[1]}_d`

  const nova = NOVA_SET_RE.exec(id)
  if (nova !== null) return `banner_StorySet_${nova[1]}`

  return null
}
