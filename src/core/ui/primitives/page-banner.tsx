import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

import { PinIcon } from '@/core/ui/primitives/pin-icon'
import { cn } from '@/lib/cn'

/**
 * 当前位置在本次会话历史里的下标。
 *
 * React Router 把 `{ usr, key, idx }` 存在 `window.history.state` 上，
 * 但 `useLocation().state` 只暴露 `usr`（用户自定义 state），拿不到 `idx`——
 * 用 `location.state.idx` 判断「能否后退」会永远为假。
 * 这里直接读 history.state；取不到（首屏、SSR、非浏览器）就当作 0。
 */
function historyIndex(): number {
  if (typeof window === 'undefined') return 0
  const idx = (window.history.state as { idx?: unknown } | null)?.idx
  return typeof idx === 'number' ? idx : 0
}

/**
 * 页首标题条（第 3 版）。
 *
 * 设计取舍：
 * - **不再做独立色块**。旧版是 `bg-ss-deep` 深蓝圆角条，与顶栏 `bg-ss-deep/85` 同色相接，
 *   两层深蓝在页顶叠成一片，既分不出层次，也把「页面内容从这里开始」这个信号吃掉了。
 *   新版只在深色页面底上放一行标题 + 细旗标，靠排版而非色块建立层级。
 * - **去掉「主页」方钮**。顶栏品牌区已是全站回首页入口，页首再放一个是重复入口；
 *   旧版又把它画成与返回钮完全对等的深蓝方钮，两个钮并排，语义权重和实际优先级相反。
 * - **返回钮固定显示**（不按历史有无忽隐忽现，避免视觉跳动），用描边而非实心白底；
 *   没有站内历史时回落首页，而不是 `navigate(-1)` 跳出站点。
 * - **旗标保留**：`PinIcon` + 标题 + 右侧缎带尾是这一族的识别特征，也是与 `RecordDialog`
 *   共用定位针的语义锚点（见 docs/ui-spec.md §6）。新版缩小尺幅、改深蓝文字，
 *   让它成为「标题」而不是「横幅」。
 */
export function PageBanner(props: {
  title: string
  /** 标题右侧的操作槽（按钮组 / 状态徽标）；窄屏自动换行到下一行 */
  actions?: ReactNode
  /** 标题下方的一行说明 */
  description?: string
  /** 是否显示返回钮；默认显示 */
  back?: boolean
  className?: string
}) {
  const navigate = useNavigate()

  return (
    <header className={cn('flex flex-wrap items-center gap-x-3 gap-y-2', props.className)}>
      {props.back !== false && (
        <button
          type="button"
          aria-label="返回"
          onClick={() => {
            if (historyIndex() > 0) void navigate(-1)
            else void navigate('/')
          }}
          className="grid size-8 shrink-0 place-items-center rounded-pill text-white/70 ring-1 ring-white/20 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
            <path
              d="M14.5 5 7.5 12l7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}

      {/* 旗标：深蓝文字 + 右侧缎带尾，尺幅收到标题级别 */}
      <div className="relative inline-flex min-w-0 items-center">
        <div className="inline-flex min-w-0 items-center gap-1.5 py-0.5 pl-2.5 pr-3">
          <PinIcon className="size-4 text-ss-cyan" />
          <h1 className="truncate text-base font-bold tracking-wide text-white">{props.title}</h1>
        </div>
        <svg viewBox="0 0 10 24" className="h-7 w-2.5 shrink-0" aria-hidden>
          <polygon points="0,0 10,12 0,24" className="fill-ss-cyan/70" />
        </svg>
      </div>

      {props.actions !== undefined && (
        <div className="ml-auto flex flex-wrap items-center gap-2">{props.actions}</div>
      )}

      {props.description !== undefined && props.description !== '' && (
        <p className="w-full text-xs leading-relaxed text-white/60">{props.description}</p>
      )}
    </header>
  )
}
