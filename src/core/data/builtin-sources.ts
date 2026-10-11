/**
 * 内置数据源预设：只预置「URL 与说明」，数据本身永远外置。
 * 本地开发用 npm run serve:data 起服务后即可一键连接。
 */
export interface BuiltinSource {
  id: string
  name: string
  url: string
  note: string
}

export const BUILTIN_SOURCES: BuiltinSource[] = [
  {
    id: 'demo-local',
    name: '本地演示数据包',
    url: 'http://localhost:4174',
    note: 'npm run serve:data 提供的 story-data（596 篇剧本）',
  },
]
