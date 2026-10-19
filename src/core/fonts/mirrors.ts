/**
 * MiSans 网页字体的镜像源清单（唯一事实来源）。
 *
 * 字体来自 https://github.com/dsrkafuu/misans —— 小米 MiSans 的子集化网页版本：
 * 每档字重切成 56 个 woff2 分片，靠 `unicode-range` 按需懒加载，
 * 所以只要引它的 CSS，缺哪个字就只下那一片。
 *
 * ⚠️ 本文件刻意保持「纯常量、无 DOM / 无 React」：
 * `vite.config.ts` 里 workbox 的运行时缓存也要引用同一份域名清单，
 * 放在这里可以避免两处漂移（node 侧的 tsconfig 没有 DOM lib）。
 *
 * ⚠️ 选项文案就是域名本身（用户明确要求「选项名称就叫这个名，不要自己缩写」），
 * 所以这张表既是镜像清单，也是设置页下拉框的显示文案。
 */
export const MISANS_MIRRORS = [
  'fastly.jsdelivr.net',
  'testingcf.jsdelivr.net',
  'cdn.jsdelivr.net',
  'cdn.jsdmirror.com',
  'cdn.jsdmirror.cn',
] as const

export type MiSansMirror = (typeof MISANS_MIRRORS)[number]

/** 默认镜像：fastly 是 jsDelivr 的海外 CDN 节点，本项目文档里一直用它举例 */
export const DEFAULT_MISANS_MIRROR: MiSansMirror = 'fastly.jsdelivr.net'

/**
 * 与上游 npm 包版本对齐。字体文件内容随版本固定（分片名里带内容哈希），
 * 升级时只改这一处，URL 与缓存键会一起变。
 */
export const MISANS_PACKAGE_VERSION = '5.0.0'

/** 本地存储里可能存着被手改过的值，读回来一律先过这道校验 */
export function isMiSansMirror(value: string): value is MiSansMirror {
  return (MISANS_MIRRORS as readonly string[]).includes(value)
}
