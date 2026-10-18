/**
 * 心链播放控制条用到的游戏图标（Unity SpriteAtlas 切图名 → ennead 素材 API）。
 *
 * 命名注意（实测踩过）：
 * - 游戏只提供 **x2 / x4** 两档倍速图标，**没有 x1**；
 * - `btn_avg_quickplay_x1.png` 画的其实是 **x2**，`btn_avg_quickplay_x2.png` 画的是 **x4**
 *   （文件名与内容错位，已用下载图逐一目视确认）；
 * - `btn_avg_quickplay_1` = 双箭头快进、`btn_avg_quickplay_2` = 单三角播放，不是倍速。
 *
 * 因此倍速按「档位 → 图标」显式映射，不靠名字猜。
 */

import { enneadAssetUrl } from '@/core/assets/cdn'

/** 控制条图标（单色/多彩小图，按 contain 等比绘制） */
export const PLAY_ICONS = {
  /** 播放 */
  play: 'btn_icon_play',
  /** 暂停 */
  pause: 'btn_icon_pause',
  /** 步进到下一句 */
  step: 'btn_icon_main_next',
  /** 从头发送 / 重播 */
  replay: 'btn_icon_reset',
  /** 快进到底 */
  skip: 'btn_avg_skip',
  /** 倍速 x2 */
  speed2: 'btn_avg_quickplay_x1',
  /** 倍速 x4 */
  speed4: 'btn_avg_quickplay_x2',
} as const

export function playIconUrl(name: string): string {
  return enneadAssetUrl(name)
}
