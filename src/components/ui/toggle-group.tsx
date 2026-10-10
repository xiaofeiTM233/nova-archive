import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const toggleVariants = cva(
  'inline-flex items-center justify-center gap-1 rounded-pill text-xs font-bold transition-colors select-none',
  'focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-ss-tint text-ss-ink-soft hover:bg-ss-tint-deep hover:text-ss-ink',
        game: 'bg-white/10 text-white/80 hover:bg-white/25 hover:text-white',
      },
      size: {
        default: 'px-2.5 py-1',
        sm: 'px-2 py-0.5 text-10px',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export const Toggle = forwardRef<
  React.ComponentRef<typeof TogglePrimitive.Root>,
  ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>
>(function Toggle({ className, variant, size, ...props }, ref) {
  return (
    <TogglePrimitive.Root ref={ref} className={cn(toggleVariants({ variant, size }), className)} {...props} />
  )
})

type ToggleGroupProps = ComponentProps<typeof ToggleGroupPrimitive.Root>

export function ToggleGroup({ className, ...props }: ToggleGroupProps) {
  return <ToggleGroupPrimitive.Root data-slot="toggle-group" className={cn('flex items-center', className)} {...props} />
}

type ToggleGroupItemProps = ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants>

export const ToggleGroupItem = forwardRef<
  React.ComponentRef<typeof ToggleGroupPrimitive.Item>,
  ToggleGroupItemProps
>(function ToggleGroupItem({ className, variant, size, ...props }, ref) {
  return (
    <ToggleGroupPrimitive.Item
      ref={ref}
      data-slot="toggle-group-item"
      className={cn(
        toggleVariants({ variant, size }),
        'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow-game',
        className,
      )}
      {...props}
    />
  )
})
