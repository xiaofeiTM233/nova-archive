import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge 需认识项目自定义令牌类，否则冲突覆盖失效：
 * - rounded-pill/game/card/bubble/phone（@theme 圆角令牌）归入 rounded 组——
 *   否则 rounded-pill 不会与 rounded-[3px] 等任意值判为同组，
 *   LineTag 等的方角覆盖会被基类胶囊圆角压掉（心声标签变全圆胶囊的根因）。
 * - text-10px（@theme 字号令牌）归入 font-size 组。
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      rounded: [{ rounded: ['pill', 'game', 'card', 'bubble', 'phone'] }],
      'font-size': [{ text: ['10px'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
