import { cn } from '@/lib/cn'

/**
 * 青色渐变分节标题条（如「消耗材料」「主旋律技能」）。
 *
 * 左端斜切改用 `clip-path`，不再给整条加 `skewX`：整条斜切会把右端圆头一起压斜，
 * 上弧被拉长、下弧被压短，看着左右不对称。投影挂在父层 `drop-shadow` 上，
 * 才会跟着斜切后的轮廓走。
 */
export function SectionBar(props: { text: string; className?: string }) {
  return (
    <div className={cn('[filter:drop-shadow(0_4px_14px_rgb(23_52_111_/_0.16))]', props.className)}>
      <div className="rounded-r-pill bg-gradient-to-r from-ss-cyan to-ss-cyan-deep py-1.5 pl-4 pr-5 text-sm font-bold text-white [clip-path:polygon(6px_0,100%_0,100%_100%,0_100%)]">
        {props.text}
      </div>
    </div>
  )
}
