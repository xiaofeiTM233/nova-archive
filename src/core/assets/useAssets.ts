import { useMemo } from 'react'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { EMOJI_FILES, PIC_FILES } from '@/core/assets/catalog'
import { useReaderStore, type PlayerGender } from '@/core/store/readerStore'

export interface AssetResolver {
  /**
   * 角色头像：按说话人/联系人 id（avg1_103 或 103）拼 ennead 立绘头像（head_{id}01_XL.png）；
   * 主角走 PLAYER_HEADS 专表；无数字或 NPC 无图时由 <img> onError 回退渐变。
   */
  avgHead(idOrSpeakerId: string): string | null
  /**
   * 主角头像（按设置页性别取，不依赖 speakerId）。
   * 调用处若已知"这是玩家在说话"，直接用它比 avgHead(speakerId) 更可靠。
   */
  playerHead(): string
  /**
   * 手机表情/图片贴纸（SetPhoneMsg 资源名，如 emoji_cry_a / pic_003）：
   * emoji_ → avgphoneemojiimsg、pic_ → avgphoneimagemsg，清单中无此文件返回 null。
   */
  phoneSticker(name: string): string | null
}

const EMOJI_SET = new Set(EMOJI_FILES)
const PIC_SET = new Set(PIC_FILES)

/**
 * 主角（玩家自建角色）头像。
 *
 * 命名与普通角色**不同**：普通角色是 `head_{id}01_XL`（矩形立绘，靠 CSS 圆形裁剪），
 * 主角是 `head_{编号}_{后缀}`，可用后缀只有 `gd / l / s / ls / ss`（实测逐个探测）：
 * - `s`  = 圆形头像、**无白框** ← 本项目用它（容器本身就是圆的，再加框会双层）
 * - `l`  = 圆形头像、带白框
 * - `gd` = 竖版半身，无框
 *
 * `avg3_100` = 女（默认），`avg3_101` = 男。性别由设置页 `playerGender` 决定，
 * 剧本里的 speakerId 只用于判定"这是玩家在说话"，不决定用哪张图。
 */
const PLAYER_HEADS: Record<PlayerGender, string> = {
  female: 'head_9100_s',
  male: 'head_9101_s',
}

/** 主角说话人 id（数据包 speakers.player.speakerIds 的常见值） */
const PLAYER_SPEAKER_IDS = new Set(['avg3_100', 'avg3_101'])

export function useAssetResolver(): AssetResolver {
  const playerGender = useReaderStore((s) => s.playerGender)
  return useMemo(() => {
    // 角色头像：speakerId（avg1_103）或纯 id（103）→ 数字 id → ennead 立绘头像
    const avgHead = (idOrSpeakerId: string): string | null => {
      if (idOrSpeakerId === '') return null
      // 主角：按当前性别取专用头像（不走 head_{id}01_XL 规则）
      if (PLAYER_SPEAKER_IDS.has(idOrSpeakerId)) return enneadAssetUrl(PLAYER_HEADS[playerGender])
      const m = /(\d+)\s*$/.exec(idOrSpeakerId)
      if (m === null) return null
      return enneadAssetUrl(`head_${m[1]}01_XL`)
    }
    // 手机贴纸：清单校验 + ennead URL（.png）
    const phoneSticker = (name: string): string | null => {
      if (name.startsWith('pic_')) {
        return PIC_SET.has(name) ? enneadAssetUrl(name) : null
      }
      return EMOJI_SET.has(name) ? enneadAssetUrl(name) : null
    }
    const playerHead = (): string => enneadAssetUrl(PLAYER_HEADS[playerGender])
    return {
      avgHead,
      playerHead,
      phoneSticker,
    }
  }, [playerGender])
}
