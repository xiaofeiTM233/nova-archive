import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

/** 圆形白底蓝图标按钮（返回/主页共用容器）。 */
export function BannerButton(props: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      className="grid size-11 shrink-0 place-items-center rounded-pill bg-white text-ss-primary shadow-game transition-transform hover:scale-105 active:scale-95"
    >
      {props.children}
    </button>
  )
}

// __PB2__
import { cn } from '@/lib/cn'

/** 定位旗标标题：左亮右深的蓝渐变 + 右侧外凸缎带尾。 */
export function BannerTitle(props: { text: string; className?: string }) {
  return (
    <div className={cn('relative inline-flex items-center', props.className)}>
      <div className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-ss-primary to-ss-primary-deep py-2 pl-4 pr-5 text-white shadow-game">
        <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
          <path
            d="M12 2a7 7 0 0 1 7 7c0 4.9-4.6 9.6-6.4 11.2a1 1 0 0 1-1.3 0C9.6 18.6 5 13.9 5 9a7 7 0 0 1 7-7Zm0 4.6A2.4 2.4 0 1 0 12 11.4 2.4 2.4 0 0 0 12 6.6Z"
            fill="currentColor"
          />
        </svg>
        <span className="text-base font-bold tracking-wide">{props.text}</span>
      </div>
      <svg viewBox="0 0 12 44" className="h-11 w-3 -ml-px" aria-hidden>
        <polygon points="0,0 12,22 0,44" className="fill-ss-primary-deep" />
      </svg>
    </div>
  )
}

/**
 * 页首：深蓝底圆角条 = 返回圆钮 + 定位旗标 + 深蓝主页方钮；
 * 左上角缀四角星装饰（对照游戏特写）。
 */
export function PageBanner({ title, children }: { title: string; children?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="relative inline-flex items-center gap-3 rounded-2xl bg-ss-deep px-3 py-2.5 pr-3.5 shadow-pop">
      <svg
        viewBox="0 0 24 24"
        className="absolute -left-1.5 -top-2 size-4 text-ss-cyan drop-shadow"
        aria-hidden
      >
        <path
          d="M12 1.5 14.6 9.4 22.5 12l-7.9 2.6L12 22.5 9.4 14.6 1.5 12l7.9-2.6Z"
          fill="currentColor"
        />
      </svg>
      <BannerButton label="返回" onClick={() => void navigate(-1)}>
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
          <path
            d="M12 4a8 8 0 1 1-7.4 5H2.5L6 4.8 9.5 9H6.7A6 6 0 1 0 12 6Z"
            fill="currentColor"
          />
        </svg>
      </BannerButton>
      <BannerTitle text={title} />
      {children}
      <button
        type="button"
        aria-label="主页"
        onClick={() => void navigate('/')}
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-ss-deep-2 text-white ring-1 ring-white/15 transition-transform hover:scale-105 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
          <path d="M4 11 12 4l8 7v9h-6v-6h-4v6H4Z" fill="currentColor" />
        </svg>
      </button>
    </div>
  )
}
