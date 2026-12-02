import type {
  ActivityThemeDoc,
  AvgCharacterDoc,
  Collection,
  ContactsDoc,
  DataPackageManifest,
  DiagnosticsDoc,
  Locale,
  MainlineTopo,
  SexWordsDoc,
  SpeakersDoc,
  Story,
  StoryRef,
} from './types'

/**
 * 数据包读取抽象 —— 查看器侧的接口，数据生产侧不关心。
 *
 * 契约类型（数据包长什么样）在 `types.ts`，那是两边共用的；
 * 这里只描述「怎么从一个包里取东西」，属于查看器的读取层。
 */
export interface DataSource {
  readonly kind: 'remote' | 'local'
  readonly id: string
  readonly name: string
  getManifest(): Promise<DataPackageManifest>
  /** 丢弃已缓存的 manifest 重新读取（「重新加载数据包」）；未实现时退化为 getManifest */
  refresh?(): Promise<DataPackageManifest>
  getCollections(): Promise<Collection[]>
  getStoryIndex(): Promise<StoryRef[]>
  getStory(idOrRef: string | StoryRef): Promise<Story>
  getSpeakers?(): Promise<SpeakersDoc>
  // AvgCharacter 原始角色表（全字段；数据包不含时该方法不存在）
  getAvgCharacter?(): Promise<AvgCharacterDoc>
  getContacts?(): Promise<ContactsDoc>
  getSexWords?(): Promise<SexWordsDoc>
  getTextTable?(locale: Locale, name: string): Promise<Record<string, string>>
  getMainlineTopo?(): Promise<MainlineTopo>
  /** 活动期次对照表（期次 ↔ 活动主题 ↔ 素材）；数据包不含时该方法不存在 */
  getActivityThemes?(): Promise<ActivityThemeDoc>
  /** 随包预置检索索引（capabilities.search 时可用；缺失/为空时回退运行时建索引） */
  getSearchIndex?(): Promise<{ docs: unknown[] } | null>
  /** 生成期诊断登记（diagnostics.json，可选；缺失时返回空表） */
  getDiagnostics?(): Promise<DiagnosticsDoc>
}
