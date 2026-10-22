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
 * `cg_npc{owner}_{n}`（NPC 所有者）同属 `cg_{owner}_{n}` 一族，但**只放行实测有素材的**所有者：
 * `133` 有 `ep_character_13301/13302`；`172/173/174` 实测 404（NPC 路人 CG 不单独出图）。
 * 与其猜前缀让用户看到破图，不如把这些留在「无预览」。
 *
 * 三族都按**篇目 id 推导**、不读正文：卡片墙是纯函数分组（`story-groups.ts`），
 * 预览图也不该为了一次 hover 去打开篇目。
 *
 * 主线章节卡（`MainlinePage` 里的 `StoryCard`）另有一套：素材名来自
 * `storychapter.bytes f8 → chapter_stage_XX`，由 `ChapterInfo.image` 携带，
 * 与本模块无关。
 */

const CG_CHARACTER_RE = /^cg_(\d+)_(\d+)$/
const CG_NPC_RE = /^cg_npc(\d+)_(\d+)$/
const CG_STANDEE_RE = /^cg_disc(\d+)$/
const NOVA_SET_RE = /^stsp_(\d+)_\d+$/

/**
 * 实测在 ennead 素材库里有 `ep_character_NNNnn` 的 NPC 所有者。
 * 新增时请先 HEAD 一把 `https://api.ennead.cc/stella/assets/ep_character_{owner}{nn}.png` 再往这里加。
 */
const NPC_OWNERS_WITH_EP: ReadonlySet<string> = new Set(['133'])

/** 篇目 id → ennead 素材 friendlyName；不认识的前缀返回 `null`。 */
export function previewAssetName(storyId: string): string | null {
  const cg = CG_CHARACTER_RE.exec(storyId)
  if (cg !== null) {
    const [, owner, part] = cg
    // 同一位旅人的第 n 张 CG：所有者 id 直接拼两位序号（cg_103_01 → ep_character_10301）
    return `ep_character_${owner}${part}`
  }

  const npc = CG_NPC_RE.exec(storyId)
  if (npc !== null) {
    const [, owner, part] = npc
    return NPC_OWNERS_WITH_EP.has(owner) ? `ep_character_${owner}${part}` : null
  }

  const standee = CG_STANDEE_RE.exec(storyId)
  if (standee !== null) return `outfit_${standee[1]}_d`

  const nova = NOVA_SET_RE.exec(storyId)
  if (nova !== null) return `banner_StorySet_${nova[1]}`

  return null
}
