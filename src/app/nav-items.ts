/**
 * 全站导航数据（纯常量/纯类型，不含组件）。
 *
 * 单独成文件的原因：`react-refresh/only-export-components` 要求
 * 组件文件只导出组件；把数据与组件混在一个文件会让 HMR 退化为整页刷新。
 */
import {
  BookOpen,
  GitBranch,
  Home,
  Library,
  Palette,
  Route,
  Search,
  Settings,
  Smartphone,
  type LucideIcon,
} from 'lucide-react'

export interface NavItemDef {
  to: string
  label: string
  /** 是否精确匹配（仅首页需要） */
  end?: boolean
  icon: LucideIcon
  /** primary = 一级常驻；overflow = 收进「⋯」 */
  tier: 'primary' | 'overflow'
  /** 平板档（768–1023px）是否仍然常驻；缺省视为不常驻 */
  keepOnTablet?: boolean
}

export const NAV_ITEMS: readonly NavItemDef[] = [
  { to: '/', label: '首页', end: true, icon: Home, tier: 'primary', keepOnTablet: true },
  { to: '/library', label: '档案库', icon: Library, tier: 'primary', keepOnTablet: true },
  { to: '/reader', label: '阅读器', icon: BookOpen, tier: 'primary', keepOnTablet: true },
  { to: '/heartlink', label: '心链', icon: Smartphone, tier: 'primary', keepOnTablet: true },
  { to: '/mainline', label: '主线', icon: Route, tier: 'primary' },
  { to: '/graph', label: '线路图', icon: GitBranch, tier: 'primary' },
  { to: '/search', label: '搜索', icon: Search, tier: 'primary' },
  { to: '/style', label: '风格', icon: Palette, tier: 'overflow' },
  { to: '/settings', label: '设置', icon: Settings, tier: 'overflow' },
]

/**
 * 断点槽位：同一套 NAV_ITEMS 按宽度档切成两条导航带。
 * - lg（≥1024px）：primary 全展开 7 项，overflow 是「风格/设置」
 * - md（768–1023px）：只留 keepOnTablet 的 4 项，其余全部进「⋯」
 */
export const LG_SLOT = {
  primary: NAV_ITEMS.filter((i) => i.tier === 'primary'),
  overflow: NAV_ITEMS.filter((i) => i.tier === 'overflow'),
} as const

export const MD_SLOT = {
  primary: NAV_ITEMS.filter((i) => i.tier === 'primary' && i.keepOnTablet === true),
  overflow: NAV_ITEMS.filter((i) => i.keepOnTablet !== true),
} as const
