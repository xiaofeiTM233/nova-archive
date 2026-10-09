import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

/** 圆形白底蓝图标按钮（返回/主页）。 */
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
      className="grid size-11 place-items-center rounded-pill bg-white text-ss-primary shadow-game transition-transform hover:scale-105 active:scale-95"
    >
      {props.children}
    </button>
  )
}

/** 定位旗标标题（蓝色渐变 + 右侧箭头缺口，用 SVG 实现）。 */
export function BannerTitle({ text }: { text: string }) {
  return (
    <div className="relative inline-flex items-center">
      <div className="inline-flex items-center gap-2 rounded-r-pill bg-gradient-to-r from-ss-primary to-ss-primary-deep py-2.5 pl-5 pr-4 text-white shadow-game">
        <svg viewBox="0 0 24 24" className="size-4.5 shrink-0" aria-hidden>
          <path
            d="M12 2a7 7 0 0 1 7 7c0 4.9-4.6 9.6-6.4 11.2a1 1 0 0 1-1.3 0C9.6 18.6 5 13.9 5 9a7 7 0 0 1 7-7Zm0 4.6A2.4 2.4 0 1 0 12 11.4 2.4 2.4 0 0 0 12 6.6Z"
            fill="currentColor"
          />
        </svg>
        <span className="text-base font-semibold tracking-wide">{text}</span>
      </div>
      <svg viewBox="0 0 14 44" className="h-11 w-3.5 -ml-px" aria-hidden>
        <polygon points="0,0 14,22 0,44" className="fill-ss-primary-deep" />
      </svg>
    </div>
  )
}

/** 页首：返回钮 + 旗标标题 + 主页钮。 */
export function PageBanner({ title }: { title: string }) {
  const navigate = useNavigate()
  return (
    <div className="flex items-center gap-3">
      <BannerButton label="返回" onClick={() => void navigate(-1)}>
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
          <path d="M12 5a7 7 0 1 1-6.3 4H3l3.5-4L10 9H7.8A5 5 0 1 0 12 7Z" fill="currentColor" />
        </svg>
      </BannerButton>
      <BannerTitle text={title} />
      <BannerButton label="主页" onClick={() => void navigate('/')}>
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
          <path d="M4 11 12 4l8 7v9h-6v-6h-4v6H4Z" fill="currentColor" />
        </svg>
      </BannerButton>
    </div>
  )
}
