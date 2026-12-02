// src/core/data/schema.test.ts
import { describe, expect, it } from 'vitest'

import {
  validateActivityThemes,
  validateCollections,
  validateDiagnostics,
  validateMainlineTopo,
  validateManifest,
  validateSpeakers,
  validateStoryIndex,
} from './schema'

const manifest = {
  schemaVersion: 3,
  packageId: 'p',
  name: '包',
  version: '1',
  defaultLocale: 'zh-CN',
  locales: ['zh-CN'],
  capabilities: {
    stories: true,
    phone: true,
    speakers: true,
    contacts: true,
    commandSchema: false,
    assets: false,
    search: true,
    branches: false,
  },
  paths: { collections: 'a.json', storyIndex: 'b.json', storiesDir: 'stories' },
}

const storyRef = {
  id: 'STm00_01',
  title: '最初的起点',
  file: 'stories/STm00_01.json',
  category: 'mainline',
  entry: 'avg',
}

describe('数据包文档校验', () => {
  it('manifest 通过，缺必填字段时报错路径可读', () => {
    expect(validateManifest(manifest).ok).toBe(true)
    const bad = validateManifest({ ...manifest, version: undefined })
    expect(bad.ok).toBe(false)
    expect(bad.ok === false && bad.errors[0]).toContain('version')
  })

  it('目录树只校验结构，不要求篇目字段齐全之外的额外内容', () => {
    const ok = validateCollections({
      collections: [
        {
          id: 'mainline',
          kind: 'mainline',
          title: '主线',
          order: 1,
          grouping: 'chapter',
          groups: [{ id: '00', title: '序章', order: 1, stories: [storyRef] }],
          storyCount: 1,
        },
      ],
    })
    expect(ok.ok).toBe(true)
    // 组里少了 stories 数组就是结构错误，不能被当成空组放过去
    expect(
      validateCollections({
        collections: [{ id: 'x', kind: 'mainline', title: 't', order: 1, grouping: 'flat', groups: [{ id: 'g', title: 'g', order: 1 }], storyCount: 0 }],
      }).ok,
    ).toBe(false)
  })

  it('篇目索引必须是数组，且每篇带 id 与 file', () => {
    expect(validateStoryIndex({ stories: [storyRef] }).ok).toBe(true)
    expect(validateStoryIndex({ stories: [{ id: 'x' }] }).ok).toBe(false)
    expect(validateStoryIndex({ stories: [] }).ok).toBe(true)
  })

  it('说话人表要求 names 的值都是字符串', () => {
    expect(validateSpeakers({ names: { avg1_103: '琥珀' } }).ok).toBe(true)
    expect(validateSpeakers({ names: { avg1_103: 103 } }).ok).toBe(false)
  })

  it('线路图节点 kind 只认 story / battle / memory', () => {
    const chapter = {
      chapter: 1,
      label: '第一章',
      name: '没有记忆的生物',
      era: '星塔历 996 年',
      nodes: [
        { script: 'STm01_01', code: '01', title: '梦醒时分', kind: 'story', depth: 0, lane: 0 },
      ],
      edges: [],
    }
    expect(validateMainlineTopo({ chapters: [chapter] }).ok).toBe(true)
    const badKind = { ...chapter, nodes: [{ ...chapter.nodes[0], kind: 'unknown' }] }
    expect(validateMainlineTopo({ chapters: [badKind] }).ok).toBe(false)
  })

  it('活动对照表允许缺素材字段', () => {
    expect(validateActivityThemes({ themes: [{ period: 1, themeId: '11100' }] }).ok).toBe(true)
    expect(validateActivityThemes({ themes: [{ period: '1', themeId: '11100' }] }).ok).toBe(false)
  })

  it('诊断登记只认 info / warn / error 三档', () => {
    expect(validateDiagnostics({ items: [{ level: 'info', code: 'A', message: 'm' }] }).ok).toBe(true)
    expect(validateDiagnostics({ items: [{ level: 'debug', code: 'A', message: 'm' }] }).ok).toBe(
      false,
    )
  })
})
