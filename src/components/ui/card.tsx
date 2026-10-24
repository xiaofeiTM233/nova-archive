import { forwardRef, type HTMLAttributes } from 'react'

import { cn } from '@/lib/utils'

/**
 * shadcn/ui Card（new-york v4 结构语义 + 游戏令牌皮肤）。
 *
 * v4 的 `flex flex-col gap-6 py-6` 间距模式不取：本项目卡壳的段落自带描边/色带
 * （卡头 border-b、青色标题条），间距由内容自定，套上会让 PlayMode / 阅读器这些
 * 「自管间距」的使用方凭空多出内边距。这里只取 v4 的**结构语义**——
 * `data-slot` 标记、CardHeader 两列 grid、CardDescription / CardAction 槽位——
 * 皮肤仍走 ss-* 游戏令牌（先例 D25：配色仍游戏配色，排版基本不变）。
 *
 * `data-slot` 是 v4 的定位约定：`has-data-[slot=card-action]` 等选择器依赖它，
 * 上层也可以用 `[&_[data-slot=card-title]]` 精确覆写某一部件。
 */

export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function Card(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="card"
      className={cn('rounded-game border border-ss-card-border bg-ss-card/85 text-card-foreground shadow-game', className)}
      {...props}
    />
  )
})

/**
 * 卡头：两列 grid（内容 + CardAction 槽位）。
 * 内容列用 `minmax(0,1fr)` 而不是 v4 的 `1fr`——1fr 的 min-width:auto 会让
 * 长标题顶破格子，`truncate` 直接失效。
 */
export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardHeader(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="card-header"
      className={cn(
        'grid auto-rows-min items-start gap-x-3 gap-y-0.5 px-4 py-2.5 has-data-[slot=card-action]:grid-cols-[minmax(0,1fr)_auto]',
        className,
      )}
      {...props}
    />
  )
})

/**
 * 卡片标题。shadcn v4 把它降成 div；这里保持 h3（与旧版 shadcn 一致）——
 * 本项目每张卡的标题都是该区块唯一标题，保住大纲语义。
 */
export const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(function CardTitle(
  { className, ...props },
  ref,
) {
  return (
    <h3
      ref={ref}
      data-slot="card-title"
      className={cn('font-semibold leading-none', className)}
      {...props}
    />
  )
})

/**
 * 标题下的辅助文字。颜色走 shadcn 语义令牌 muted-foreground（已映射 ss-ink-soft）。
 */
export const CardDescription = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLParagraphElement>
>(function CardDescription({ className, ...props }, ref) {
  return (
    <p
      ref={ref}
      data-slot="card-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  )
})

/** 卡头右上角槽位（徽章 / 按钮），v4 新增：固定在两行的右列，不参与标题换行。 */
export const CardAction = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardAction(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  )
})

export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardContent(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="card-content"
      className={cn('px-6', className)}
      {...props}
    />
  )
})

export const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardFooter(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-slot="card-footer"
      className={cn('flex items-center px-6', className)}
      {...props}
    />
  )
})
