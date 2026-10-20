import { forwardRef, type ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/** 文本输入框：尺寸与配色对齐 `SelectTrigger`，全站表单只有这一种输入框外观。 */
export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(function Input(
  { className, type = 'text', ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-9 w-full min-w-0 items-center rounded-game border border-input bg-white px-3 py-1 text-sm text-ss-ink shadow-game/30 transition-colors',
        'placeholder:text-ss-ink-faint',
        'focus:outline-none focus-visible:border-ss-primary focus-visible:ring-2 focus-visible:ring-ring/40',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})
