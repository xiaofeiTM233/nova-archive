import { cn } from '@/lib/cn'

/** 节点连接线：细亮线 + 两端圆珠。 */
export function TopoLink(props: { className?: string }) {
  return (
    <div className={cn('flex shrink-0 items-center self-center', props.className ?? 'w-12')}>
      <span className="size-2 rounded-pill bg-white/80 shadow-game" aria-hidden />
      <span className="h-0.5 flex-1 bg-white/70" aria-hidden />
      <span className="size-2 rounded-pill bg-white/80 shadow-game" aria-hidden />
    </div>
  )
}
