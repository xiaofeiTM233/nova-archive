import { useRef, useState, type ReactNode } from 'react'

import { pageTitle } from '@/app/nav-items'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { BUILTIN_SOURCES } from '@/core/data/builtin-sources'
import {
  createFileMapSource,
  pickLocalDirectory,
  supportsDirectoryPicker,
} from '@/core/data/sources'
import { MISANS_MIRRORS, type MiSansMirror } from '@/core/fonts/mirrors'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { useFontStore } from '@/core/store/fontStore'
import { useReaderStore } from '@/core/store/readerStore'
import { PageBanner } from '@/core/ui/primitives/page-banner'

/** 设置页的一张分组卡：标题行（可挂状态徽章）+ 紧凑正文，不再额外画一条表头分隔线。 */
function SettingsCard(props: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="px-5 py-4">
        <div className="mb-3 flex min-w-0 items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-ss-primary">{props.title}</h2>
          {props.badge}
        </div>
        {props.children}
      </CardContent>
    </Card>
  )
}

/** 卡内小节标题（数据源卡里区分内置 / 远程 / 本地）。 */
function SectionLabel(props: { children: ReactNode }) {
  return (
    <div className="text-xs font-semibold tracking-wide text-ss-ink-faint">{props.children}</div>
  )
}

/** 数据包信息的键值行。 */
function InfoRow(props: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-14 shrink-0 text-xs text-ss-ink-faint">{props.k}</span>
      <span
        className={
          props.mono === true
            ? 'min-w-0 truncate font-mono text-xs text-ss-ink'
            : 'min-w-0 text-sm text-ss-ink-soft'
        }
      >
        {props.v}
      </span>
    </div>
  )
}

export function SettingsPage() {
  const {
    remoteSources,
    manifest,
    status,
    error,
    activeSource,
    removeRemote,
    activateRemote,
    activate,
    deactivate,
  } = useDataSourceStore()
  const playerName = useReaderStore((s) => s.playerName)
  const setPlayerName = useReaderStore((s) => s.setPlayerName)
  const honorSize = useReaderStore((s) => s.honorSize)
  const setHonorSize = useReaderStore((s) => s.setHonorSize)
  const stripBreaks = useReaderStore((s) => s.stripBreaks)
  const setStripBreaks = useReaderStore((s) => s.setStripBreaks)
  const playerGender = useReaderStore((s) => s.playerGender)
  const setPlayerGender = useReaderStore((s) => s.setPlayerGender)
  const miSansMirror = useFontStore((s) => s.miSansMirror)
  const setMiSansMirror = useFontStore((s) => s.setMiSansMirror)
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const canDirectory = supportsDirectoryPicker()
  const loading = status === 'loading'

  return (
    <div className="space-y-4">
      <PageBanner title={pageTitle('/settings')} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* 左列：数据源（接入方式 + 当前连接状态 + 断开） */}
        <SettingsCard
          title="数据源"
          badge={
            activeSource === null ? (
              <Badge variant="outline">未连接</Badge>
            ) : (
              <Badge variant="cyan" className="max-w-40 truncate">
                {activeSource.name}
              </Badge>
            )
          }
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <SectionLabel>内置数据源</SectionLabel>
              <ul className="divide-y divide-ss-row-line rounded-game border border-ss-card-border">
                {BUILTIN_SOURCES.map((b) => {
                  const active = activeSource?.id === `remote:${b.url}`
                  const saved = remoteSources.some((r) => r.url === b.url)
                  return (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-3 px-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-ss-ink-strong">{b.name}</div>
                        <div className="truncate font-mono text-xs text-ss-ink-faint">{b.url}</div>
                      </div>
                      {active ? (
                        <Badge variant="cyan">已连接</Badge>
                      ) : (
                        <Button
                          size="sm"
                          disabled={loading}
                          onClick={() => void activateRemote(b.url, b.name)}
                        >
                          {saved ? '切换' : '连接'}
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="space-y-2">
              <SectionLabel>远程数据源</SectionLabel>
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (url.trim() === '' || loading) return
                  void activateRemote(url, name === '' ? undefined : name)
                  setUrl('')
                  setName('')
                }}
              >
                <Input
                  aria-label="数据包根目录 URL"
                  className="min-w-48 flex-1 font-mono text-xs"
                  placeholder="数据包根目录 URL"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <Input
                  aria-label="备注名"
                  className="w-32 text-xs"
                  placeholder="备注名（可选）"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={url.trim() === '' || loading}>
                  连接
                </Button>
              </form>
              {remoteSources.length > 0 && (
                <ul className="divide-y divide-ss-row-line">
                  {remoteSources.map((r) => {
                    const active = activeSource?.id === `remote:${r.url}`
                    return (
                      <li key={r.url} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div className="min-w-0">
                          <div className={active ? 'text-ss-primary' : 'text-ss-ink'}>
                            {r.name ?? r.url}
                          </div>
                          <div className="truncate font-mono text-xs text-ss-ink-faint">
                            {r.url}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          {!active && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void activateRemote(r.url, r.name)}
                            >
                              切换
                            </Button>
                          )}
                          <Button size="sm" variant="danger" onClick={() => removeRemote(r.url)}>
                            移除
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <FieldSeparator />

            <div className="space-y-2">
              <SectionLabel>本地数据包</SectionLabel>
              <div className="flex flex-wrap items-center gap-2">
                {canDirectory ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      void pickLocalDirectory().then((src) => {
                        if (src !== null) void activate(src)
                      })
                    }}
                  >
                    选择文件夹（目录授权）
                  </Button>
                ) : (
                  <span className="text-xs text-ss-ink-faint">浏览器不支持目录授权</span>
                )}
                <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()}>
                  选择文件夹（兜底）
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  multiple
                  // @ts-expect-error 非标准属性，全平台兜底选择目录
                  webkitdirectory="true"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    if (files.length > 0) {
                      void activate(createFileMapSource(files, files[0]?.name ?? '本地导入'))
                    }
                    e.target.value = ''
                  }}
                />
              </div>
            </div>

            {loading && <p className="text-xs text-ss-ink-soft">正在读取数据包…</p>}
            {status === 'error' && <FieldError>{error}</FieldError>}

            {activeSource !== null && (
              <>
                <FieldSeparator />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-mono text-xs text-ss-ink-faint">
                    {activeSource.id}
                  </span>
                  <Button size="sm" variant="ghost" onClick={deactivate}>
                    断开当前数据源
                  </Button>
                </div>
              </>
            )}
          </div>
        </SettingsCard>

        {/* 右列：阅读偏好 / 字体 / 数据包信息 */}
        <div className="space-y-4">
          <SettingsCard title="阅读偏好">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="player-name">主角名</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="player-name"
                    className="w-40"
                    placeholder="默认取数据包设置"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                  />
                  {playerName !== '' && (
                    <Button size="sm" variant="ghost" onClick={() => setPlayerName('')}>
                      恢复默认
                    </Button>
                  )}
                </div>
              </Field>

              <Field>
                <FieldLabel>主角性别</FieldLabel>
                <ToggleGroup
                  type="single"
                  value={playerGender}
                  onValueChange={(v) => {
                    if (v === 'female' || v === 'male') setPlayerGender(v)
                  }}
                  className="w-fit rounded-pill border border-ss-card-border bg-ss-tint p-0.5"
                >
                  <ToggleGroupItem value="female" size="sm" className="px-3 py-0">
                    女（她）
                  </ToggleGroupItem>
                  <ToggleGroupItem value="male" size="sm" className="px-3 py-0">
                    男（他）
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>

              <FieldSeparator />

              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="honor-size">允许魔术字改变字号</FieldLabel>
                </FieldContent>
                <Switch id="honor-size" checked={honorSize} onCheckedChange={setHonorSize} />
              </Field>

              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="strip-breaks">移除换行</FieldLabel>
                </FieldContent>
                <Switch id="strip-breaks" checked={stripBreaks} onCheckedChange={setStripBreaks} />
              </Field>
            </FieldGroup>
          </SettingsCard>

          <SettingsCard title="字体">
            <Field orientation="horizontal">
              <FieldLabel htmlFor="misans-mirror">MiSans 镜像源</FieldLabel>
              <Select
                value={miSansMirror}
                onValueChange={(v) => setMiSansMirror(v as MiSansMirror)}
              >
                <SelectTrigger
                  id="misans-mirror"
                  className="w-52 font-mono text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MISANS_MIRRORS.map((m) => (
                    <SelectItem key={m} value={m} className="font-mono text-xs">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </SettingsCard>

          {manifest !== null && (
            <SettingsCard
              title="数据包信息"
              badge={<Badge variant="outline">v{manifest.version}</Badge>}
            >
              <div className="space-y-2">
                <InfoRow k="名称" v={manifest.name} />
                <InfoRow k="包 ID" v={manifest.packageId} mono />
                <InfoRow
                  k="能力"
                  v={Object.entries(manifest.capabilities)
                    .filter(([, v]) => v)
                    .map(([k]) => k)
                    .join(' / ')}
                />
                {manifest.attribution?.notice !== undefined && (
                  <p className="border-t border-ss-row-line pt-2 text-xs text-ss-ink-faint">
                    {manifest.attribution.notice}
                  </p>
                )}
              </div>
            </SettingsCard>
          )}
        </div>
      </div>
    </div>
  )
}
