import { forwardRef, type ButtonHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

/** 游戏风格按钮（占位样式，截图到位后按 ui-spec 调整）。 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-game border font-ui',
        'transition-colors duration-150 select-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-accent',
        'disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-4 py-2 text-sm',
        variant === 'primary' &&
          'border-ss-accent/70 bg-gradient-to-b from-ss-bg-raised to-ss-bg-panel text-ss-accent shadow-game hover:border-ss-accent hover:from-ss-bg-panel hover:to-ss-bg-raised active:translate-y-px',
        variant === 'ghost' &&
          'border-transparent bg-transparent text-ss-text-dim hover:bg-ss-bg-raised hover:text-ss-text',
        variant === 'danger' &&
          'border-ss-danger/70 bg-transparent text-ss-danger hover:bg-ss-danger/15',
        className,
      )}
      {...props}
    />
  )
})
