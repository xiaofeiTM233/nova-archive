// src/features/collections/story-groups.test.ts
import { describe, expect, it } from 'vitest'

import { buildAllGroups, type GroupingCollection } from './story-groups'
import type { ActivityTheme } from '@/core/data/types'

/** 最小篇目引用：分组只读 id / title / category / entry / ownerId / contactId / commandCount。 */
function ref(
  id: string,
  title: string,
  extra: Partial<{ ownerId: string; contactId: string; commandCount: number }> = {},
) {
  return {
    id,
    title,
    file: `stories/${id}.json`,
    category: id.slice(0, 3).toLowerCase(),
    entry: 'avg' as const,
    ...extra,
  }
}

function build(overrides: Partial<Parameters<typeof buildAllGroups>[0]> = {}) {
  const storyIndex = [
    ref('STm00_01', '最初的起点'),
    ref('STm00_02', '最初的起点'),
    ref('STm01_01', '梦醒时分'),
    ref('PM10301', '联系人 · 第1话', { ownerId: '103', contactId: '103', commandCount: 10 }),
    ref('PM10302', '联系人 · 第2话', { ownerId: '103', contactId: '103', commandCount: 12 }),
    ref('CG_110_01', '寻猫记 · 其一'),
    ref('CG_110_02', '寻猫记 · 其二'),
    ref('BBm00_01', '序章气泡'),
    ref('GD_gacha', '抽卡演示'),
    ref('DP_single01', '单人委托'),
  ]
  const collections: GroupingCollection[] = [
    {
      kind: 'mainline',
      groups: [
        { id: '00', title: '序章', stories: [ref('STm00_01', '最初的起点'), ref('STm00_02', '最初的起点')] },
        { id: '01', title: '第一章', stories: [ref('STm01_01', '梦醒时分')] },
      ],
    },
    {
      kind: 'cg',
      groups: [
        { id: 'CG_110', title: '寻猫记', stories: [ref('CG_110_01', '寻猫记 · 其一'), ref('CG_110_02', '寻猫记 · 其二')] },
      ],
    },
    {
      kind: 'character',
      groups: [
        {
          id: '103',
          title: '琥珀',
          stories: [
            ref('PM10301', '联系人 · 第1话', { ownerId: '103', contactId: '103' }),
            ref('PM10302', '联系人 · 第2话', { ownerId: '103', contactId: '103' }),
          ],
        },
      ],
    },
    {
      kind: 'battle-bubble',
      groups: [{ id: 'bbm00', title: '序章', stories: [ref('BBm00_01', '序章气泡')] }],
    },
  ]

  return buildAllGroups({
    collections,
    storyIndex,
    speakerNames: { avg1_103: '琥珀' },
    contactById: { '103': { name: '琥珀', signature: '已读不回是犯罪' } },
    chapterById: {},
    activityThemeByPeriod: {} as Record<number, ActivityTheme>,
    activityImageByStoryId: {},
    ...overrides,
  })
}

describe('档案库分组', () => {
  it('目录树覆盖到的篇目全部归入分类，一篇不丢', () => {
    const groups = build()
    const total = [...groups.values()].reduce((n, g) => n + g.storyCount, 0)
    // 10 篇全部有归属：3 主线 + 2 心链 + 2 CG + 1 气泡 + 1 其它（gd_gacha）+ 1 委托
    expect(total).toBe(10)
  })

  it('同组同名篇目按摘要或后缀区分，第一行保留原名', () => {
    const groups = build()
    const mainline = groups.get('mainline')
    const names = mainline?.sets.flatMap((s) => s.items.map((i) => i.name)) ?? []
    expect(names[0]).toBe('最初的起点')
    expect(new Set(names).size).toBe(names.length)
  })

  it('显式排除项落到「其它」，不占活动分类', () => {
    const groups = build()
    const other = groups.get('other')
    const ids = other?.sets.flatMap((s) => s.items.map((i) => i.id)) ?? []
    expect(ids).toContain('GD_gacha')
    expect(ids).toContain('DP_single01')
  })

  it('心链按联系人聚成一组，档名取联系人名与签名', () => {
    const groups = build()
    const heartlink = groups.get('heartlink')
    expect(heartlink?.sets).toHaveLength(1)
    expect(heartlink?.sets[0]?.title).toBe('琥珀')
    expect(heartlink?.sets[0]?.subtitle).toBe('已读不回是犯罪')
    expect(heartlink?.sets[0]?.items.map((i) => i.id)).toEqual(['PM10301', 'PM10302'])
  })

  it('未知前缀的篇目兜底进「其它」，不会凭空消失', () => {
    const groups = build({
      storyIndex: [...buildInputIndex(), ref('ZZ_unknown_01', '野生篇目')],
    })
    const other = groups.get('other')
    const ids = other?.sets.flatMap((s) => s.items.map((i) => i.id)) ?? []
    expect(ids).toContain('ZZ_unknown_01')
  })
})

function buildInputIndex() {
  return [
    ref('STm00_01', '最初的起点'),
    ref('STm00_02', '最初的起点'),
    ref('STm01_01', '梦醒时分'),
    ref('PM10301', '联系人 · 第1话', { ownerId: '103', contactId: '103', commandCount: 10 }),
    ref('PM10302', '联系人 · 第2话', { ownerId: '103', contactId: '103', commandCount: 12 }),
    ref('CG_110_01', '寻猫记 · 其一'),
    ref('CG_110_02', '寻猫记 · 其二'),
    ref('BBm00_01', '序章气泡'),
    ref('GD_gacha', '抽卡演示'),
    ref('DP_single01', '单人委托'),
  ]
}
