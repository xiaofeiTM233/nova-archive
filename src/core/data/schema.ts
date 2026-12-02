/**
 * zod 运行时校验 —— 数据包契约的守门员。
 *
 * 原则（对齐 docs/data-model.md §0.9）：
 * - 宽松解析：只校验必要字段；多余字段忽略。
 * - 校验失败时给出**人可读**的错误列表（便于排查自建数据包）。
 * - 通过校验后返回「原始 JSON」而非 zod 输出，避免字段被 strip。
 */
import { z } from 'zod'

import type {
  ActivityThemeDoc,
  AvgCharacterDoc,
  Collection,
  ContactsDoc,
  DataPackageManifest,
  DiagnosticsDoc,
  MainlineTopo,
  SexWordsDoc,
  SpeakersDoc,
  Story,
  StoryRef,
} from './types'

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

const contentGroupSchema: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    title: z.string(),
    subtitle: z.string().optional(),
    era: z.string().optional(),
    order: z.number(),
    stages: z.array(contentGroupSchema).optional(),
    stories: z.array(storyRefSchema),
  }),
)

const collectionsSchema = z.object({
  collections: z.array(
    z.object({
      id: z.string().min(1),
      kind: z.string(),
      title: z.string(),
      description: z.string().optional(),
      order: z.number(),
      grouping: z.string(),
      groups: z.array(contentGroupSchema),
      storyCount: z.number(),
    }),
  ),
})

const storyIndexSchema = z.object({ stories: z.array(storyRefSchema) })

const speakersSchema = z.object({
  names: z.record(z.string(), z.string()),
  narrationIds: z.array(z.string()).optional(),
  player: z
    .object({
      speakerIds: z.array(z.string()),
      talkIds: z.array(z.string()).optional(),
      defaultName: z.string(),
      placeholders: z.array(z.string()),
    })
    .optional(),
})

const contactsSchema = z.object({
  contacts: z.array(
    z.object({
      id: z.string().min(1),
      kind: z.enum(['character', 'group']),
      name: z.string(),
      signature: z.string().optional(),
      landmark: z.string().optional(),
      speakerIds: z.array(z.string()).optional(),
    }),
  ),
})

const sexWordsSchema = z.object({
  words: z.record(
    z.string(),
    z.object({ female: z.string(), male: z.string() }),
  ),
})

const avgCharacterSchema = z.object({
  records: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().optional(),
      surfix: z.string().optional(),
      nameBgColor: z.string().optional(),
      reuse: z.string().optional(),
      ver: z.string().optional(),
    }),
  ),
})

const mainlineNodeSchema: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    script: z.string().min(1),
    storyId: z.string().optional(),
    code: z.string(),
    title: z.string(),
    desc: z.string().optional(),
    banner: z.string().optional(),
    kind: z.enum(['story', 'battle', 'memory']),
    time: z.string().optional(),
    depth: z.number(),
    lane: z.number(),
    be: z.array(mainlineNodeSchema).optional(),
  }),
)

const mainlineTopoSchema = z.object({
  chapters: z.array(
    z.object({
      chapter: z.number(),
      label: z.string(),
      name: z.string(),
      era: z.string(),
      image: z.string().optional(),
      nodes: z.array(mainlineNodeSchema),
      edges: z.array(z.object({ from: z.string(), to: z.string() })),
      colTimes: z.array(z.array(z.string())).optional(),
    }),
  ),
})

const activityThemesSchema = z.object({
  themes: z.array(
    z.object({
      period: z.number(),
      themeId: z.string(),
      banner: z.string().optional(),
      background: z.string().optional(),
      icon: z.string().optional(),
      titleLogo: z.string().optional(),
      stories: z.record(z.string(), z.string()).optional(),
    }),
  ),
})

const diagnosticsSchema = z.object({
  items: z.array(
    z.object({
      level: z.enum(['info', 'warn', 'error']),
      code: z.string(),
      message: z.string(),
      storyId: z.string().optional(),
      cmd: z.string().optional(),
      commandIndex: z.number().optional(),
    }),
  ),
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

export function validateCollections(json: unknown): ValidationResult<Collection[]> {
  const result = collectionsSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: (json as { collections: Collection[] }).collections }
}

export function validateStoryIndex(json: unknown): ValidationResult<StoryRef[]> {
  const result = storyIndexSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: (json as { stories: StoryRef[] }).stories }
}

export function validateSpeakers(json: unknown): ValidationResult<SpeakersDoc> {
  const result = speakersSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as SpeakersDoc }
}

export function validateContacts(json: unknown): ValidationResult<ContactsDoc> {
  const result = contactsSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as ContactsDoc }
}

export function validateSexWords(json: unknown): ValidationResult<SexWordsDoc> {
  const result = sexWordsSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as SexWordsDoc }
}

export function validateAvgCharacter(json: unknown): ValidationResult<AvgCharacterDoc> {
  const result = avgCharacterSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as AvgCharacterDoc }
}

export function validateMainlineTopo(json: unknown): ValidationResult<MainlineTopo> {
  const result = mainlineTopoSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as MainlineTopo }
}

export function validateActivityThemes(json: unknown): ValidationResult<ActivityThemeDoc> {
  const result = activityThemesSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as ActivityThemeDoc }
}

export function validateDiagnostics(json: unknown): ValidationResult<DiagnosticsDoc> {
  const result = diagnosticsSchema.safeParse(json)
  if (!result.success) return { ok: false, errors: formatIssues(result.error) }
  return { ok: true, value: json as DiagnosticsDoc }
}

/** 数据包格式版本兼容检查：本软件支持的 schemaVersion 范围 */
export const SUPPORTED_SCHEMA_VERSIONS = [3] as const

export function checkSchemaVersion(manifest: DataPackageManifest): string | null {
  const v = manifest.schemaVersion
  if ((SUPPORTED_SCHEMA_VERSIONS as readonly number[]).includes(v)) return null
  return `数据包 schemaVersion=${v}，本软件支持 ${SUPPORTED_SCHEMA_VERSIONS.join('/')}。请更新软件或数据包。`
}
