/**
 * 多集故事的接续推导 —— 主线拓扑之外的「下一话 / 返回卡片」出口。
 *
 * 主线的接续按**线路图拓扑**走（`features/topo/next-story.ts`：分叉取车道最近者、
 * 跳过战斗关、跨章接首卡）。其它多集故事（诺瓦异闻 / 心链 / CG 剧情 / NPC 杂谈 /
 * 活动期 …）没有拓扑图，它们的顺序就是**档案库里那张卡片里的篇目顺序**——
 * 分组规则的唯一实现在 `features/collections/story-groups.ts`（一张卡 = 一组相关篇目）。
 *
 * 所以这里不重写一遍分组，而是消费那份分组的产物（`buildAllGroups` 的输出），
 * 把「卡片内第 N 篇 → 第 N+1 篇」摊平成 `storyId → 卡片内位置` 的表：
 * 卡片怎么分、组内怎么排，改的仍是那一个文件，阅读器的出口自动跟着变。
 *
 * 显示名用**篇目原始标题**（而不是卡片里的组内显示名）：
 * 心链的组内名被剥掉了所有者前缀（`第01话`），原始标题才有「琥珀 · 第01话」
 * 这种认得出人的写法；原始标题里的「上 / 中 / 下」再按 `partName` 归一成「其一 / 其二」。
 */
import type { CollectionKey } from '@/features/collections/collection-meta'
import { partName, type CollectionGroups } from '@/features/collections/story-groups'

/** 一话（卡片里的一篇）。 */
export interface EpisodeRef {
  /** 篇目 id */
  storyId: string
  /** 显示名（「寻猫记 · 其二」/「琥珀 · 第02话」） */
  name: string
  /** 在卡片里的序号（1 起） */
  index: number
}

/** 一话在多集故事里的位置 + 它的下一话。 */
export interface EpisodeSlot {
  /** 所属分类（`/library?kind=` 的取值，也是「返回档案库」的落地页） */
  collectionKey: CollectionKey
  /** 所属卡片标题（诺瓦异闻章名 / 故事集名 / 角色名） */
  seriesTitle: string
  /** 本篇是卡片里的第几话（1 起） */
  index: number
  /** 卡片里共几话 */
  total: number
  /** 下一话；读完最后一话时为 null */
  next: EpisodeRef | null
}

/**
 * 卡片顺序 → 位置表。
 *
 * 只收**多话**的卡片（两篇及以上）：一篇一卡的分类（CG 立绘 / 单人委托 / 战斗气泡 …）
 * 没有「下一话」，也不必给「返回卡片」的出口 —— 它们本来就是从卡片点进来的。
 *
 * @param groups `buildAllGroups` 的产物（每个分类的卡片列表）
 * @param titleOf 篇目 id → 原始标题；取不到时退回卡片里的组内显示名
 */
export function buildEpisodeSlots(
  groups: Map<CollectionKey, CollectionGroups>,
  titleOf: (storyId: string) => string | undefined,
): Map<string, EpisodeSlot> {
  const map = new Map<string, EpisodeSlot>()
  for (const [key, cg] of groups) {
    for (const set of cg.sets) {
      const items = set.items
      if (items.length < 2) continue
      const nameOf = (id: string, fallback: string): string =>
        partName(titleOf(id) ?? fallback)
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i]
        const nxt = i + 1 < items.length ? items[i + 1] : undefined
        map.set(item.id, {
          collectionKey: key,
          seriesTitle: set.title,
          index: i + 1,
          total: items.length,
          next:
            nxt === undefined
              ? null
              : { storyId: nxt.id, name: nameOf(nxt.id, nxt.name), index: i + 2 },
        })
      }
    }
  }
  return map
}

/** 「下一话」按钮文案（与主线同格式：下一话 · 篇名）。 */
export function episodeNextLabel(next: EpisodeRef): string {
  return '下一话 · ' + next.name
}

/** 「下一话」的目标 URL。播放模式直入播放且从头播（不吃上一遍的结尾进度）。 */
export function episodeNextUrl(next: EpisodeRef, mode: 'full' | 'play' = 'play'): string {
  const p = new URLSearchParams({ story: next.storyId })
  if (mode === 'play') {
    p.set('mode', 'play')
    p.set('fresh', '1')
  }
  return '/reader?' + p.toString()
}

/** 「返回档案库」：回到这篇所属分类的卡片墙（多集故事的「返回」出口）。 */
export function episodeBackUrl(slot: EpisodeSlot): string {
  return '/library?kind=' + slot.collectionKey
}
