import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge 需认识项目自定义令牌类，否则冲突覆盖失效：
 * - rounded-pill/game/card/bubble/phone（@theme 圆角令牌）归入 rounded 组——
 *   否则 rounded-pill 不会与 rounded-[3px] 等任意值判为同组，
 *   LineTag 等的方角覆盖会被基类胶囊圆角压掉（心声标签变全圆胶囊的根因）。
 * - text-10px / text-bubble（@theme 字号令牌）归入 font-size 组。
 * - shadow-bubble（@theme 阴影令牌）归入 shadow 组。
 * - border-phone-pad（机身描边宽度）**必须**归入 border-w 组：
 *   否则 twMerge 会把它当成 `border-color`（`border-<color>` 模式），
 *   与同一行的 `border-ss-deep` 判为冲突而**把它丢掉**——
 *   症状是手机外框描边直接消失（元素上只剩 border-ss-deep，宽度回退 0）。
 *
 * ⚠️ 新增任何 `rounded-*` / `text-*` / `shadow-*` / `border-*` 自定义令牌都必须在此登记，
 *    否则覆盖会静默失效（见 docs/ui-spec.md §11）。
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      rounded: [{ rounded: ['pill', 'game', 'card', 'bubble', 'phone'] }],
      'font-size': [{ text: ['10px', 'bubble'] }],
      shadow: [{ shadow: ['game', 'pop', 'bubble'] }],
      'border-w': [{ border: ['phone-pad'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
