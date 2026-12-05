/**
 * 内置数据源预设：只预置「URL 与名称」，数据本身永远外置。
 */
export interface BuiltinSource {
  id: string
  name: string
  url: string
  /** 没有上次连接时自动连的那一条；全表只能有一条 */
  default?: boolean
}

export const BUILTIN_SOURCES: BuiltinSource[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    url: 'https://nova-data.02000721.xyz/data',
    default: true,
  },
  {
    id: 'demo-local',
    name: '本地演示数据包',
    url: 'http://localhost:4174',
  },
]

/** 默认内置源：首次启动（`lastActive` 为空）由 `SourceAutoLoader` 自动连接。 */
export const DEFAULT_BUILTIN_SOURCE = BUILTIN_SOURCES.find((b) => b.default === true)
