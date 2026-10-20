import * as LabelPrimitive from '@radix-ui/react-label'
import { forwardRef, type ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/** 表单标签：点击即聚焦关联控件（靠 `htmlFor` 与控件 `id` 配对）。 */
export const Label = forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  ComponentProps<typeof LabelPrimitive.Root>
>(function Label({ className, ...props }, ref) {
  return (
    <LabelPrimitive.Root
      ref={ref}
      className={cn(
        'text-sm font-semibold text-ss-ink-strong select-none',
        'peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})
