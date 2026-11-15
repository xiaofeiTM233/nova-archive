/**
 * 设置页 · 阅读偏好分区。
 *
 * 只放「读剧情时看得见效果」的偏好：主角身份（名字 / 性别）、台词语言版本与台词渲染开关。
 * 每项都即时生效、写入 `readerStore`（持久化 key 不变），没有「保存」按钮。
 */
import { Languages, RotateCcw, SlidersHorizontal, UserRound } from 'lucide-react'

import { DEFAULT_PLAYER_NAME, useReaderStore } from '@/core/store/reader-store'

import { SetButton, SetGroupTitle, SetInput, SetRow, SetSection, SetSegmented, SetSwitch } from './ui'

export function ReadingPanel() {
  const playerName = useReaderStore((s) => s.playerName)
  const setPlayerName = useReaderStore((s) => s.setPlayerName)
  const playerGender = useReaderStore((s) => s.playerGender)
  const setPlayerGender = useReaderStore((s) => s.setPlayerGender)
  const honorSize = useReaderStore((s) => s.honorSize)
  const setHonorSize = useReaderStore((s) => s.setHonorSize)
  const stripBreaks = useReaderStore((s) => s.stripBreaks)
  const setStripBreaks = useReaderStore((s) => s.setStripBreaks)
  const textLang = useReaderStore((s) => s.textLang)
  const setTextLang = useReaderStore((s) => s.setTextLang)
  const voiceLang = useReaderStore((s) => s.voiceLang)
  const setVoiceLang = useReaderStore((s) => s.setVoiceLang)

  const changed = playerName !== ''

  return (
    <div className="space-y-4">
      <SetSection icon={UserRound} title="主角">
        <SetRow label="主角名" stacked>
          <div className="flex items-center gap-2">
            <SetInput
              aria-label="主角名"
              className="max-w-60"
              placeholder={DEFAULT_PLAYER_NAME}
              value={playerName}
              maxLength={24}
              onChange={(e) => setPlayerName(e.target.value)}
            />
            <SetButton
              variant="quiet"
              icon={RotateCcw}
              disabled={!changed}
              onClick={() => setPlayerName('')}
            >
              恢复默认
            </SetButton>
          </div>
        </SetRow>

        <SetRow label="主角性别">
          <SetSegmented
            ariaLabel="主角性别"
            value={playerGender}
            onChange={setPlayerGender}
            options={[
              { value: 'female', label: '女（她）' },
              { value: 'male', label: '男（他）' },
            ]}
          />
        </SetRow>
      </SetSection>

      <SetSection icon={Languages} title="台词版本">
        <SetRow label="文本语言" hint="同一句台词的中文 / 日文版本">
          <SetSegmented
            ariaLabel="文本语言"
            value={textLang}
            onChange={setTextLang}
            options={[
              { value: 'cn', label: '中文' },
              { value: 'jp', label: '日文' },
            ]}
          />
        </SetRow>
        <SetRow label="语音语言" hint="字幕跟随中配或日配的那一版译文">
          <SetSegmented
            ariaLabel="语音语言"
            value={voiceLang}
            onChange={setVoiceLang}
            options={[
              { value: 'cn', label: '中配' },
              { value: 'jp', label: '日配' },
            ]}
          />
        </SetRow>
      </SetSection>

      <SetSection icon={SlidersHorizontal} title="台词渲染">
        <div className="space-y-0.5">
          <SetGroupTitle>显示</SetGroupTitle>
          <SetRow label="允许魔术字改变字号">
            <SetSwitch
              checked={honorSize}
              onCheckedChange={setHonorSize}
              label="允许魔术字改变字号"
            />
          </SetRow>
          <SetRow label="移除换行">
            <SetSwitch checked={stripBreaks} onCheckedChange={setStripBreaks} label="移除换行" />
          </SetRow>
        </div>
      </SetSection>
    </div>
  )
}
