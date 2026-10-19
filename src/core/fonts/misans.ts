import { MISANS_PACKAGE_VERSION, type MiSansMirror } from '@/core/fonts/mirrors'

/**
 * MiSans 网页字体的加载器（按镜像源注入 `<link rel="stylesheet">`）。
 *
 * 为什么不自己写 `@font-face`：
 * 上游把每档字重切成 **56 个 woff2 分片**，靠 `unicode-range` 让浏览器只下载
 * 当前页面真正用到的字。手写 `@font-face` 要么丢掉分片（一次性拉几 MB），
 * 要么得把 56 条规则抄进仓库——所以直接引它的 CSS 才是正确用法。
 *
 * 为什么引 CSS 就够、不用管 family 名：
 * 上游 CSS 里 56 条 `@font-face` 统一写 `font-family: MiSans`，
 * 每档字重单独一份 CSS（Bold=700、Demibold=600），
 * 因此同时引两份后，`font-family: MiSans` + `font-weight: 600/700` 就能正确路由，
 * 不会像系统安装版那样因为文件内 family 名混乱而被浏览器「合成」假粗细。
 */

/** 本项目粗体族实际用到的两档字重（对应 `font-semibold` 600 / `font-bold` 700） */
const MISANS_WEIGHTS = ['Demibold', 'Bold'] as const

type MiSansWeight = (typeof MISANS_WEIGHTS)[number]

/** 注入到 DOM 的 link 用这个 data 属性认领，切镜像时按它清理 */
const LINK_ATTR = 'data-misans'

/** 单档字重的 CSS 地址，例：https://fastly.jsdelivr.net/npm/misans@5.0.0/lib/Normal/MiSans-Bold.min.css */
export function miSansCssUrl(mirror: MiSansMirror, weight: MiSansWeight): string {
  return `https://${mirror}/npm/misans@${MISANS_PACKAGE_VERSION}/lib/Normal/MiSans-${weight}.min.css`
}

/**
 * 让页面使用指定镜像的 MiSans。幂等：重复调用同一镜像不会重复插 link。
 *
 * 切镜像时**先删后建**而不是改 `href`——改 href 在部分浏览器上会保留旧的
 * `@font-face` 规则直到新样式表就绪，两份规则并存时字重可能被旧的那份抢先命中。
 * 代价是一次极短的 fallback 闪烁（`font-display: swap` 本来就是这么设计的）。
 */
export function applyMiSansMirror(mirror: MiSansMirror): void {
  if (typeof document === 'undefined') return
  const head = document.head

  const existing = Array.from(head.querySelectorAll<HTMLLinkElement>(`link[${LINK_ATTR}]`))
  const upToDate =
    existing.length === MISANS_WEIGHTS.length &&
    MISANS_WEIGHTS.every((weight) =>
      existing.some((el) => el.dataset.misans === weight && el.href === miSansCssUrl(mirror, weight)),
    )
  if (upToDate) return

  for (const el of existing) el.remove()

  for (const weight of MISANS_WEIGHTS) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = miSansCssUrl(mirror, weight)
    link.dataset.misans = weight
    // 字体 CSS 不阻塞首屏渲染：拿不到就先用系统字体，拿到再换（font-display: swap）
    link.crossOrigin = 'anonymous'
    head.appendChild(link)
  }
}
