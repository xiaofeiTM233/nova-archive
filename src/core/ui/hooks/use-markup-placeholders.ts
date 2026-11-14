/**
 * 占位符组装（独立文件以满足 react-refresh 的纯组件导出约束）：
 * 主角名 + ==SEXn== 性别代词（按设置的主角性别与数据包词表取词）。
 */
import { useMemo } from 'react'

import { useReaderStore } from '@/core/store/reader-store'
import type { MarkupPlaceholders } from '@/core/parse/markup'

export function useMarkupPlaceholders(playerName: string): MarkupPlaceholders {
  const gender = useReaderStore((s) => s.playerGender)
  const words = useReaderStore((s) => s.sexWords)
  return useMemo(() => {
    const ph: MarkupPlaceholders = { PLAYER_NAME: playerName }
    for (const [n, w] of Object.entries(words)) {
      const v = gender === 'male' ? w.male : w.female
      if (v !== '') ph['SEX' + n] = v
    }
    return ph
  }, [playerName, gender, words])
}
