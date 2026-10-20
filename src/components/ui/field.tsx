import * as SeparatorPrimitive from '@radix-ui/react-separator'
import { forwardRef, type ComponentProps, type HTMLAttributes } from 'react'

import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** 字段列表容器：同一张卡片里的多行字段纵向排列。 */
export function FieldGroup({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="group" className={cn('flex w-full flex-col gap-3', className)} {...props} />
}

/**
 * 单个字段行。
 * - `vertical`：标签在上、控件在下（输入框类）。
 * - `horizontal`：标签/说明在左、控件在右（开关类）。
 */
export function Field({
  orientation = 'vertical',
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { orientation?: 'vertical' | 'horizontal' }) {
  return (
    <div
      role="group"
      data-orientation={orientation}
      className={cn(
        'flex w-full',
        orientation === 'horizontal'
          ? 'flex-wrap items-center justify-between gap-3'
          : 'flex-col gap-1.5',
        className,
      )}
      {...props}
    />
  )
}

/** 字段标签：始终与控件 `id` 配对，点击标签即聚焦控件。 */
export const FieldLabel = forwardRef<
  React.ComponentRef<typeof Label>,
  ComponentProps<typeof Label>
>(function FieldLabel({ className, ...props }, ref) {
  return <Label ref={ref} className={cn('text-sm font-semibold text-ss-ink-strong', className)} {...props} />
})

/** 字段内容区：`horizontal` 下用 `flex-1` 顶开，保持控件靠右对齐。 */
export function FieldContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex min-w-0 flex-1 flex-col gap-1', className)} {...props} />
}

/** 字段间细分隔线。 */
export const FieldSeparator = forwardRef<
  React.ComponentRef<typeof SeparatorPrimitive.Root>,
  ComponentProps<typeof SeparatorPrimitive.Root>
>(function FieldSeparator({ className, ...props }, ref) {
  return (
    <SeparatorPrimitive.Root
      ref={ref}
      className={cn('my-1 h-px w-full shrink-0 bg-ss-row-line', className)}
      {...props}
    />
  )
})

/** 字段级错误提示：只渲染数据层已有的错误文本。 */
export function FieldError({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      role="alert"
      className={cn('whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-ss-danger', className)}
      {...props}
    />
  )
}
