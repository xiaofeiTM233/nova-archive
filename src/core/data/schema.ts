/**
 * zod 运行时校验 —— 数据包契约的守门员。
 *
 * 原则（对齐 docs/data-model.md §0.9）：
 * - 宽松解析：只校验必要字段；多余字段忽略。
 * - 校验失败时给出**人可读**的错误列表（便于排查自建数据包）。
 * - 通过校验后返回「原始 JSON」而非 zod 输出，避免字段被 strip。
 */
import { z } from 'zod'

import type { DataPackageManifest, Story, StoryRef } from './types'

const capabilitiesSchema = z.object({
  stories: z.boolean(),
  phone: z.boolean(),
  speakers: z.boolean(),
  avgCharacter: z.boolean().optional(),
  contacts: z.boolean(),
  sexWords: z.boolean().optional(),
  commandSchema: z.boolean(),
  assets: z.boolean(),
  search: z.boolean(),
  branches: z.boolean(),
})

const pathsSchema = z.object({
  collections: z.string(),
  storyIndex: z.string(),
  storiesDir: z.string(),
  commandSchema: z.string().optional(),
  optionSets: z.string().optional(),
  speakers: z.string().optional(),
  avgCharacter: z.string().optional(),
  contacts: z.string().optional(),
  sexWords: z.string().optional(),
  textDir: z.string().optional(),
  assetMap: z.string().optional(),
  searchIndex: z.string().optional(),
  activityThemes: z.string().optional(),
})

const manifestSchema = z.object({
  schemaVersion: z.number().int(),
  packageId: z.string().min(1),
  name: z.string().min(1),
  version: z.string().min(1),
  gameVersion: z.string().optional(),
  generatedAt: z.string().optional(),
  defaultLocale: z.string(),
  locales: z.array(z.string()),
  capabilities: capabilitiesSchema,
  paths: pathsSchema,
  attribution: z
    .object({
      sourceName: z.string().optional(),
      sourceUrl: z.string().optional(),
      license: z.string().optional(),
      notice: z.string().optional(),
    })
    .optional(),
})

const storyRefSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  summary: z.string().optional(),
  orderLabel: z.string().optional(),
  file: z.string().min(1),
  category: z.string(),
  entry: z.string(),
  ownerId: z.string().optional(),
  contactId: z.string().optional(),
  chapterId: z.string().optional(),
  episodeId: z.string().optional(),
  jumpTargets: z.array(z.string()).optional(),
  hasBranch: z.boolean().optional(),
  commandCount: z.number().optional(),
  tags: z.array(z.string()).optional(),
})

/** 命令参数：标量或嵌套数组（SetChoiceBegin 等的选项列是嵌套数组），递归定义 */
const storyParam: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(storyParam)]),
)

const storySchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  summary: z.string(),
  category: z.string(),
  entry: z.string(),
  locale: z.string(),
  commands: z.array(
    z.object({
      cmd: z.string().min(1),
      param: z.array(storyParam),
    }),
  ),
  meta: z.unknown().optional(),
})

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] }

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const path = i.path.length > 0 ? i.path.join('.') : '<根>'
    return `${path}: ${i.message}`
  })
}

export function validateManifest(json: unknown): ValidationResult<DataPackageManifest> {
  const result = manifestSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as DataPackageManifest }
}

export function validateStoryRef(json: unknown): ValidationResult<StoryRef> {
  const result = storyRefSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as StoryRef }
}

export function validateStory(json: unknown): ValidationResult<Story> {
  const result = storySchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as Story }
}

/** 数据包格式版本兼容检查：本软件支持的 schemaVersion 范围 */
export const SUPPORTED_SCHEMA_VERSIONS = [3] as const

export function checkSchemaVersion(manifest: DataPackageManifest): string | null {
  const v = manifest.schemaVersion
  if ((SUPPORTED_SCHEMA_VERSIONS as readonly number[]).includes(v)) return null
  return `数据包 schemaVersion=${v}，本软件支持 ${SUPPORTED_SCHEMA_VERSIONS.join('/')}。请更新软件或数据包。`
}
