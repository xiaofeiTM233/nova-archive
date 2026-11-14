/**
 * 内置数据源预设：只预置「URL 与名称」，数据本身永远外置。
 */
export interface BuiltinSource {
  id: string
  name: string
  url: string
}

export const BUILTIN_SOURCES: BuiltinSource[] = [
  {
    id: 'demo-local',
    name: '本地演示数据包',
    url: 'http://localhost:4174',
  },
]
