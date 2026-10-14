import { useMemo } from 'react'

import { enneadAssetUrl } from '@/core/assets/cdn'
import { EMOJI_FILES, PIC_FILES } from '@/core/assets/catalog'

export interface AssetResolver {
  /**
   * 角色头像：按说话人/联系人 id（avg1_103 或 103）拼 ennead 立绘头像（head_{id}01_XL.png）；
   * 无数字或 NPC 无图时由 <img> onError 回退渐变。
   */
  avgHead(idOrSpeakerId: string): string | null
  /**
   * 手机表情/图片贴纸（SetPhoneMsg 资源名，如 emoji_cry_a / pic_003）：
   * emoji_ → avgphoneemojimsg、pic_ → avgphoneimagemsg，清单中无此文件返回 null。
   */
  phoneSticker(name: string): string | null
}

const EMOJI_SET = new Set(EMOJI_FILES)
const PIC_SET = new Set(PIC_FILES)

export function useAssetResolver(): AssetResolver {
  return useMemo(() => {
    // 角色头像：speakerId（avg1_103）或纯 id（103）→ 数字 id → ennead 立绘头像
    const avgHead = (idOrSpeakerId: string): string | null => {
      if (idOrSpeakerId === '') return null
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
    return {
      avgHead,
      phoneSticker,
    }
  }, [])
}
