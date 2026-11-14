/**
 * 全站导航数据（纯常量/纯类型，不含组件）。
 *
 * 单独成文件的原因：`react-refresh/only-export-components` 要求
 * 组件文件只导出组件；把数据与组件混在一个文件会让 HMR 退化为整页刷新。
 */
import {
  GitBranch,
  Home,
  Library,
  Palette,
  Route,
  Search,
  Settings,
  Smartphone,
  Waypoints,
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

export const NAV_ITEMS = [
  { to: '/', label: '首页', end: true, icon: Home, tier: 'primary', keepOnTablet: true },
  { to: '/library', label: '档案库', icon: Library, tier: 'primary', keepOnTablet: true },
  { to: '/heartlink', label: '心链', icon: Smartphone, tier: 'primary', keepOnTablet: true },
  { to: '/mainline', label: '主线', icon: Route, tier: 'primary' },
  { to: '/graph', label: '线路图', icon: GitBranch, tier: 'primary' },
  { to: '/search', label: '搜索', icon: Search, tier: 'primary' },
  { to: '/mapping', label: '映射', icon: Waypoints, tier: 'overflow' },
  { to: '/style', label: '风格', icon: Palette, tier: 'overflow' },
  { to: '/settings', label: '设置', icon: Settings, tier: 'overflow' },
] as const satisfies readonly NavItemDef[]

/**
 * 阅读器页首标题：阅读器不是导航分区（从卡片墙 / 线路图 / 搜索结果**跳进来**的目的页），
 * 所以不进 NAV_ITEMS 占一个 tab；但 `PageBanner` 标题仍要单一来源，就挂在这里。
 */
export const READER_TITLE = '阅读器'

/** 已登记的导航分区路由（从 NAV_ITEMS 派生，不另写一份列表）。
 * 注意：`/reader` 不是导航分区，被 45ffa09 移出 NAV_ITEMS，不在本类型里——见 READER_TITLE。 */
export type NavRoute = (typeof NAV_ITEMS)[number]['to']

/**
 * 页面标题文案 = 该路由在顶栏的那个 tab 标签。
 *
 * 页首 `PageBanner` 的标题必须原样取自这里，不允许各页面自拟
 * （「设置 · 数据源」「全文检索」「剧情阅读器」这类名字已禁，见 docs/ui-spec.md §12.11）。
 * 参数类型是 NavRoute 联合，写错路由会在编译期报错；标签也只有一个来源，改顶栏不会和页首脱钩。
 */
export function pageTitle(to: NavRoute): string {
  for (const item of NAV_ITEMS) if (item.to === to) return item.label
  throw new Error('未登记的导航项：' + to)
}

/**
 * 断点槽位：同一套 NAV_ITEMS 按宽度档切成两条导航带。
 * - lg（≥1024px）：primary 全展开 6 项，overflow 是「映射/风格/设置」
 * - md（768–1023px）：只留 keepOnTablet 的 3 项，其余全部进「⋯」
 *
 * 先收宽成 NavItemDef[] 再切：`as const` 会让缺省键的成员变成没有该属性的
 * 字面量类型，直接 filter 后访问 `keepOnTablet` 会报「属性不存在」。
 */
const ALL_ITEMS: readonly NavItemDef[] = NAV_ITEMS

export const LG_SLOT = {
  primary: ALL_ITEMS.filter((i) => i.tier === 'primary'),
  overflow: ALL_ITEMS.filter((i) => i.tier === 'overflow'),
} as const

export const MD_SLOT = {
  primary: ALL_ITEMS.filter((i) => i.tier === 'primary' && i.keepOnTablet === true),
  overflow: ALL_ITEMS.filter((i) => i.keepOnTablet !== true),
} as const
