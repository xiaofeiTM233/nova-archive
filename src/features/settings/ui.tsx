/**
 * 设置页专用 UI 原语。
 *
 * 为什么另起一套而不复用 `src/components/ui/field|input|switch`：
 * 设置页的控件密度与语义和其它页面不同——一行一个开关、一列地址列表、带确认的危险操作，
 * 旧 form 家族是按「通用表单」设计的，套在这里要么控件松、要么层级糊。
 * 本文件只服务设置页，命名带 `Set` 前缀，跟全站 shadcn 原语不重名、互不影响。
 *
 * 视觉一律走 `src/index.css` 的 ss-* 令牌；这里**不新增**任何自定义
 * `rounded-*` / `text-*` / `shadow-*` 类，因此无需改 `src/lib/cn.ts` 的 twMerge 登记。
 */
import { forwardRef, useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  CircleAlert,
  Info,
  Loader2,
  X,
  type LucideIcon,
} from 'lucide-react'

import { cn } from '@/lib/cn'

/* ------------------------------------------------------------------ */
/* 分区（设置页骨架）                                                   */
/* ------------------------------------------------------------------ */

/**
 * 一个设置分区：青色渐变分节条 + 白卡正文。
 *
 * 分节条取自游戏「消耗材料」那条青色渐变（`SectionBar` 同款语言），
 * 但**不做 skew**——设置页需要平直的标题条来承载右侧操作槽，
 * 斜切会让右上角的按钮跟着歪。
 */
export function SetSection(props: {
  icon: LucideIcon
  title: string
  /** 标题右侧的状态/操作槽 */
  aside?: ReactNode
  children: ReactNode
  /** 取消正文内距（列表类分区自己控制行距） */
  flush?: boolean
  className?: string
}) {
  const Icon = props.icon
  return (
    <section className={cn('overflow-hidden rounded-game bg-white shadow-[0_6px_24px_rgb(23_52_111_/_0.12)]', props.className)}>
      <header className="flex items-center gap-2 bg-gradient-to-r from-ss-cyan to-ss-cyan-deep px-3 py-2">
        <Icon className="size-4 shrink-0 text-white" aria-hidden />
        <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-white">{props.title}</h2>
        {props.aside !== undefined && <div className="shrink-0">{props.aside}</div>}
      </header>
      <div className={props.flush === true ? undefined : 'px-4 py-4'}>{props.children}</div>
    </section>
  )
}

/** 分区内的小节标题（分区卡里再分组时用）。 */
export function SetGroupTitle(props: { children: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-2 flex items-baseline gap-2', props.className)}>
      <span className="h-3 w-0.5 shrink-0 rounded-pill bg-ss-primary/60" aria-hidden />
      <h3 className="text-xs font-semibold text-ss-ink-soft">{props.children}</h3>
      {props.hint !== undefined && (
        <span className="ml-auto text-10px text-ss-ink-faint">{props.hint}</span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 字段行                                                              */
/* ------------------------------------------------------------------ */

/**
 * 一行设置项：左侧标签（可带说明），右侧控件。
 * `stacked` 让控件换到下一行占满宽度（输入框、列表这类宽控件）。
 */
export function SetRow(props: {
  label: ReactNode
  /** 字段级说明（只写「这个开关影响什么」，不写解释性长句，见 ui-spec §12.10） */
  hint?: ReactNode
  htmlFor?: string
  /** 右侧控件 */
  children?: ReactNode
  stacked?: boolean
  /** 与其它行之间画分隔线（默认画） */
  divided?: boolean
  className?: string
}) {
  const label = (
    <div className="min-w-0">
      <span className="block text-sm font-semibold text-ss-ink-strong">{props.label}</span>
      {props.hint !== undefined && (
        <span className="mt-0.5 block text-xs leading-4 text-ss-ink-faint">{props.hint}</span>
      )}
    </div>
  )
  return (
    <div
      className={cn(
        'py-3 first:pt-0 last:pb-0',
        props.divided !== false && 'border-t border-ss-row-line first:border-t-0',
        props.stacked === true
          ? 'space-y-2'
          : 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
        props.className,
      )}
    >
      {props.htmlFor !== undefined ? (
        <label htmlFor={props.htmlFor} className="min-w-0 cursor-pointer">
          {label}
        </label>
      ) : (
        label
      )}
      {props.children !== undefined && (
        <div className={props.stacked === true ? undefined : 'shrink-0'}>{props.children}</div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 开关                                                                */
/* ------------------------------------------------------------------ */

/** 药丸开关：轨道浅蓝 / 打开主色，滑块白色。语义等同 checkbox，键盘可操作。 */
export const SetSwitch = forwardRef<
  HTMLButtonElement,
  Omit<ComponentProps<'button'>, 'onChange' | 'children'> & {
    checked: boolean
    onCheckedChange: (v: boolean) => void
    label?: string
  }
>(function SetSwitch({ checked, onCheckedChange, label, className, disabled, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-pill border border-transparent transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-primary',
        'disabled:cursor-not-allowed disabled:opacity-45',
        checked ? 'bg-ss-primary' : 'bg-ss-tint-deep hover:bg-[#cfdff7]',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          'block size-4 rounded-pill bg-white shadow-game transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0.5',
        )}
      />
    </button>
  )
})

/* ------------------------------------------------------------------ */
/* 分段选择                                                            */
/* ------------------------------------------------------------------ */

/** 分段选择器：胶囊底槽 + 选中项白底主色字（比 ToggleGroup 更紧凑，适合 2~4 项）。 */
export function SetSegmented<T extends string>(props: {
  value: T
  options: ReadonlyArray<{ value: T; label: ReactNode }>
  onChange: (v: T) => void
  ariaLabel: string
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={props.ariaLabel}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-pill border border-ss-card-border bg-ss-tint p-0.5',
        props.className,
      )}
    >
      {props.options.map((opt) => {
        const active = opt.value === props.value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => props.onChange(opt.value)}
            className={cn(
              'rounded-pill px-3 py-1 text-xs transition-colors',
              active
                ? 'bg-white font-semibold text-ss-primary shadow-game'
                : 'text-ss-ink-soft hover:text-ss-ink',
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 按钮                                                                */
/* ------------------------------------------------------------------ */

type SetButtonVariant = 'solid' | 'outline' | 'quiet' | 'danger'

/** 设置页按钮。`solid` 只给「当前分区的主操作」，一屏最多一个。 */
export function SetButton(props: {
  variant?: SetButtonVariant
  icon?: LucideIcon
  /** 进行中：显示转圈并禁用 */
  loading?: boolean
  children?: ReactNode
} & ComponentProps<'button'>) {
  const { variant = 'outline', icon: Icon, loading = false, children, className, disabled, ...rest } = props
  return (
    <button
      type="button"
      disabled={disabled === true || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-game px-3 py-1.5 text-xs font-semibold transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-primary',
        'disabled:cursor-not-allowed disabled:opacity-45',
        variant === 'solid' &&
          'bg-ss-primary text-white shadow-game hover:bg-ss-primary-deep',
        variant === 'outline' &&
          'border border-ss-primary/45 bg-white text-ss-primary hover:border-ss-primary hover:bg-ss-tint',
        variant === 'quiet' && 'text-ss-ink-soft hover:bg-ss-tint hover:text-ss-ink',
        variant === 'danger' &&
          'border border-ss-danger/40 bg-white text-ss-danger hover:border-ss-danger hover:bg-ss-danger/10',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
      ) : (
        Icon !== undefined && <Icon className="size-3.5 shrink-0" aria-hidden />
      )}
      {children}
    </button>
  )
}

/** 图标按钮（行尾的移除 / 重连等）。 */
export function SetIconButton(props: {
  icon: LucideIcon
  label: string
  tone?: 'default' | 'danger'
} & ComponentProps<'button'>) {
  const { icon: Icon, label, tone = 'default', className, ...rest } = props
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-pill transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-primary',
        'disabled:cursor-not-allowed disabled:opacity-40',
        tone === 'danger'
          ? 'text-ss-ink-faint hover:bg-ss-danger/12 hover:text-ss-danger'
          : 'text-ss-ink-faint hover:bg-ss-tint hover:text-ss-ink-soft',
        className,
      )}
      {...rest}
    >
      <Icon className="size-3.5" aria-hidden />
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* 状态点 / 标签                                                       */
/* ------------------------------------------------------------------ */

/** 数据源连接状态点 + 文案。 */
export function SetStatusPill(props: { status: 'idle' | 'loading' | 'ready' | 'error' }) {
  const meta = {
    idle: { dot: 'bg-ss-ink-faint', text: '未连接', cls: 'bg-ss-tint text-ss-ink-soft' },
    loading: { dot: 'bg-amber-400 animate-pulse', text: '连接中', cls: 'bg-amber-50 text-amber-700' },
    ready: { dot: 'bg-emerald-500', text: '已连接', cls: 'bg-emerald-50 text-emerald-700' },
    error: { dot: 'bg-ss-danger', text: '连接失败', cls: 'bg-ss-danger/10 text-ss-danger' },
  }[props.status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2 py-0.5 text-10px font-semibold',
        meta.cls,
      )}
    >
      <span className={cn('block size-1.5 rounded-pill', meta.dot)} aria-hidden />
      {meta.text}
    </span>
  )
}

/** 中性小标签（能力项、版本号等）。 */
export function SetTag(props: { children: ReactNode; tone?: 'default' | 'on' | 'off' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-pill px-2 py-0.5 text-10px font-medium',
        props.tone === 'on' && 'bg-ss-cyan-soft text-ss-primary-deep',
        props.tone === 'off' && 'bg-ss-tint text-ss-ink-faint line-through',
        (props.tone === undefined || props.tone === 'default') &&
          'bg-ss-tint text-ss-ink-soft',
      )}
    >
      {props.children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* 列表行                                                              */
/* ------------------------------------------------------------------ */

/**
 * 地址列表里的一行。`current` 时左侧亮主色竖条 + 浅底，
 * 让「现在用的是哪一条」不靠读文字也能看出来。
 */
export function SetListItem(props: {
  title: ReactNode
  subtitle?: ReactNode
  current?: boolean
  actions?: ReactNode
  leading?: ReactNode
  onClick?: () => void
}) {
  const interactive = props.onClick !== undefined
  const Wrapper = interactive ? 'button' : 'div'
  return (
    <Wrapper
      {...(interactive ? { type: 'button' as const, onClick: props.onClick } : {})}
      className={cn(
        'flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors',
        props.current === true ? 'bg-ss-tint/70' : 'hover:bg-ss-tint/40',
        interactive && 'cursor-pointer',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'h-7 w-0.5 shrink-0 rounded-pill',
          props.current === true ? 'bg-ss-primary' : 'bg-transparent',
        )}
      />
      {props.leading !== undefined && <span className="shrink-0">{props.leading}</span>}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-sm',
            props.current === true ? 'font-semibold text-ss-primary' : 'font-medium text-ss-ink-strong',
          )}
        >
          {props.title}
        </span>
        {props.subtitle !== undefined && (
          <span className="mt-0.5 block truncate font-mono text-10px leading-4 text-ss-ink-faint">
            {props.subtitle}
          </span>
        )}
      </span>
      {props.actions !== undefined && (
        <span className="flex shrink-0 items-center gap-1">{props.actions}</span>
      )}
    </Wrapper>
  )
}

/** 列表盒子：圆角描边 + 分隔线的容器。 */
export function SetList(props: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'divide-y divide-ss-row-line overflow-hidden rounded-game border border-ss-card-border bg-white',
        props.className,
      )}
    >
      {props.children}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 输入框                                                              */
/* ------------------------------------------------------------------ */

/** 文本输入。样式对齐 SelectTrigger（h-9、白底、浅蓝描边）。 */
export const SetInput = forwardRef<HTMLInputElement, ComponentProps<'input'>>(function SetInput(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        'flex h-9 w-full min-w-0 items-center rounded-game border border-ss-card-border bg-white px-3 text-sm text-ss-ink transition-colors',
        'placeholder:text-ss-ink-faint',
        'focus:outline-none focus-visible:border-ss-primary focus-visible:ring-2 focus-visible:ring-ss-primary/25',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})

/* ------------------------------------------------------------------ */
/* 反馈条                                                              */
/* ------------------------------------------------------------------ */

export type SetNoticeTone = 'info' | 'success' | 'warning' | 'error'

/** 分区内的反馈条：图标 + 正文 + 可选关闭。用于错误 / 操作结果。 */
export function SetNotice(props: {
  tone?: SetNoticeTone
  children: ReactNode
  onDismiss?: () => void
  className?: string
}) {
  const { tone = 'info' } = props
  const Icon = {
    info: Info,
    success: Check,
    warning: AlertTriangle,
    error: CircleAlert,
  }[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-game border px-3 py-2 text-xs leading-relaxed',
        tone === 'info' && 'border-ss-card-border bg-ss-tint/70 text-ss-ink-soft',
        tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
        tone === 'warning' && 'border-amber-200 bg-amber-50 text-amber-800',
        tone === 'error' && 'border-ss-danger/30 bg-ss-danger/8 text-ss-danger',
        props.className,
      )}
    >
      <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 whitespace-pre-wrap break-words">{props.children}</div>
      {props.onDismiss !== undefined && (
        <button
          type="button"
          aria-label="关闭提示"
          onClick={props.onDismiss}
          className="-mr-1 -mt-0.5 grid size-5 shrink-0 place-items-center rounded-pill opacity-60 transition-opacity hover:opacity-100"
        >
          <X className="size-3" aria-hidden />
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 二次确认                                                            */
/* ------------------------------------------------------------------ */

/**
 * 危险操作的行内二次确认。不弹系统 `confirm()`：
 * 设置页的危险操作都很轻（断开 / 移除 / 清缓存），行内确认既拦得住误触，
 * 又不打断页面；`Esc` 与「取消」都能退出，确认按钮自动聚焦。
 */
export function SetConfirm(props: {
  question: string
  confirmLabel: string
  icon?: LucideIcon
  tone?: 'danger' | 'warning'
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') props.onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [props])

  const Icon = props.icon ?? AlertTriangle
  return (
    <div
      role="alertdialog"
      aria-label={props.question}
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-game border px-3 py-2',
        props.tone === 'warning'
          ? 'border-amber-300/70 bg-amber-50'
          : 'border-ss-danger/35 bg-ss-danger/8',
      )}
    >
      <Icon
        className={cn(
          'size-4 shrink-0',
          props.tone === 'warning' ? 'text-amber-600' : 'text-ss-danger',
        )}
        aria-hidden
      />
      <span className="min-w-0 flex-1 text-xs font-medium text-ss-ink-strong">{props.question}</span>
      <div className="flex shrink-0 items-center gap-1.5">
        <SetButton variant="quiet" onClick={props.onCancel}>
          取消
        </SetButton>
        <button
          ref={ref}
          type="button"
          onClick={props.onConfirm}
          className={cn(
            'inline-flex items-center rounded-game px-3 py-1.5 text-xs font-semibold text-white shadow-game transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-primary',
            props.tone === 'warning'
              ? 'bg-amber-600 hover:bg-amber-700'
              : 'bg-ss-danger hover:bg-[#c94858]',
          )}
        >
          {props.confirmLabel}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 下拉框                                                              */
/* ------------------------------------------------------------------ */

/**
 * 原生 `<select>` 的壳。
 *
 * 镜像源只有 5 个固定选项、且要能一眼看全，原生 select 比 Radix 弹层更稳
 * （弹层在窄屏可能被视口裁切）。`.appearance-none` 去掉系统箭头，右侧自绘。
 */
export const SetSelect = forwardRef<
  HTMLSelectElement,
  ComponentProps<'select'> & { wrapperClassName?: string }
>(function SetSelect({ className, wrapperClassName, children, ...props }, ref) {
  return (
    <span className={cn('relative block', wrapperClassName)}>
      <select
        ref={ref}
        className={cn(
          'h-9 w-full cursor-pointer appearance-none rounded-game border border-ss-card-border bg-white pl-3 pr-8 text-xs text-ss-ink transition-colors',
          'focus:outline-none focus-visible:border-ss-primary focus-visible:ring-2 focus-visible:ring-ss-primary/25',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ss-ink-faint"
        aria-hidden
      />
    </span>
  )
})

/* ------------------------------------------------------------------ */
/* 存储用量条                                                          */
/* ------------------------------------------------------------------ */

/** 缓存占用条：只画比例，不画刻度——设置页不需要读精确值。 */
export function SetMeter(props: { ratio: number; tone?: 'primary' | 'warning' }) {
  const pct = Math.max(0, Math.min(1, props.ratio)) * 100
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-pill bg-ss-tint-deep" role="presentation">
      <div
        className={cn(
          'h-full rounded-pill transition-[width] duration-300',
          props.tone === 'warning' ? 'bg-ss-danger' : 'bg-ss-primary',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

