import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge 需认识项目自定义令牌类，否则冲突覆盖失效：
 * - rounded-pill/game/card/bubble/phone（@theme 圆角令牌）归入 rounded 组——
 *   否则 rounded-pill 不会与 rounded-[3px] 等任意值判为同组，
 *   LineTag 等的方角覆盖会被基类胶囊圆角压掉（心声标签变全圆胶囊的根因）。
 * - text-10px / text-bubble（@theme 字号令牌）归入 font-size 组。
 * - shadow-bubble（@theme 阴影令牌）归入 shadow 组。
 *
 * ⚠️ 新增任何 `rounded-*` / `text-*` / `shadow-*` 自定义令牌都必须在此登记，
 *    否则覆盖会静默失效（见 docs/ui-spec.md §11）。
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      rounded: [{ rounded: ['pill', 'game', 'card', 'bubble', 'phone'] }],
      'font-size': [{ text: ['10px', 'bubble'] }],
      shadow: [{ shadow: ['game', 'pop', 'bubble'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
