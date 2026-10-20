import { useRef, useState, type ReactNode } from 'react'
import { Database, Package, Plug, SlidersHorizontal, Unplug, type LucideIcon } from 'lucide-react'

import { pageTitle } from '@/app/nav-items'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Field,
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
import { cn } from '@/lib/utils'

/**
 * 设置页的一张分组卡：图标 + 标题 + 右侧状态徽章的卡头，下方紧凑正文。
 * 卡头带一条细分隔线，把「这张卡是什么」和「里面能改什么」分开。
 */
function SettingsCard(props: {
  icon: LucideIcon
  title: string
  badge?: ReactNode
  children: ReactNode
  className?: string
}) {
  const Icon = props.icon
  return (
    <Card className={cn('overflow-hidden bg-white/95 shadow-[0_6px_24px_rgb(23_52_111_/_0.10)]', props.className)}>
      <div className="flex items-center gap-2 border-b border-ss-row-line bg-ss-tint/70 px-4 py-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-white text-ss-primary shadow-bubble">
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 truncate text-sm font-semibold text-ss-ink-strong">{props.title}</h2>
        {props.badge !== undefined && <div className="ml-auto shrink-0">{props.badge}</div>}
      </div>
      <CardContent className="px-4 py-4">{props.children}</CardContent>
    </Card>
  )
}

/** 卡内小节标题：小色条 + 文字，比纯灰字有锚点。 */
function SectionLabel(props: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-semibold text-ss-ink-soft">
      <span className="h-3 w-0.5 shrink-0 rounded-pill bg-ss-primary/50" aria-hidden="true" />
      {props.children}
    </div>
  )
}

/** 数据源列表容器：内置与已保存的远程源共用同一套盒子。 */
function ListBox(props: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-ss-row-line overflow-hidden rounded-game border border-ss-card-border bg-ss-tint/40">
      {props.children}
    </ul>
  )
}

/** 数据包信息的键值行。 */
function InfoRow(props: { k: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="w-14 shrink-0 text-xs text-ss-ink-faint">{props.k}</dt>
      <dd className="min-w-0 flex-1 text-sm text-ss-ink-soft">{props.children}</dd>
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
  const capabilities =
    manifest === null
      ? []
      : Object.entries(manifest.capabilities)
          .filter(([, on]) => on)
          .map(([key]) => key)

  return (
    <div className="space-y-4">
      <PageBanner title={pageTitle('/settings')} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SettingsCard
          icon={Database}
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
              <ListBox>
                {BUILTIN_SOURCES.map((b) => {
                  const active = activeSource?.id === `remote:${b.url}`
                  const saved = remoteSources.some((r) => r.url === b.url)
                  return (
                    <li
                      key={b.id}
                      className="flex items-center gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-white/55"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-ss-ink-strong">{b.name}</div>
                        <div className="truncate font-mono text-10px leading-4 text-ss-ink-faint">
                          {b.url}
                        </div>
                      </div>
                      {active ? (
                        <Badge variant="cyan">已连接</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant={saved ? 'ghost' : 'primary'}
                          disabled={loading}
                          onClick={() => void activateRemote(b.url, b.name)}
                        >
                          {saved ? '切换' : '连接'}
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ListBox>
            </div>

            <div className="space-y-2">
              <SectionLabel>远程数据源</SectionLabel>
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (url.trim() === '' || loading) return
                  void activateRemote(url, name === '' ? undefined : name)
                  setUrl('')
                  setName('')
                }}
              >
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="数据包根目录 URL"
                    className="min-w-0 flex-1 font-mono text-xs"
                    placeholder="数据包根目录 URL"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <Button type="submit" size="sm" disabled={url.trim() === '' || loading}>
                    <Plug className="size-3.5" aria-hidden="true" />
                    连接
                  </Button>
                </div>
                <Input
                  aria-label="备注名"
                  className="text-xs"
                  placeholder="备注名（可选）"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </form>
              {remoteSources.length > 0 && (
                <ListBox>
                  {remoteSources.map((r) => {
                    const active = activeSource?.id === `remote:${r.url}`
                    return (
                      <li
                        key={r.url}
                        className="flex items-center gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-white/55"
                      >
                        <div className="min-w-0 flex-1">
                          <div
                            className={cn(
                              'truncate font-medium',
                              active ? 'text-ss-primary' : 'text-ss-ink-strong',
                            )}
                          >
                            {r.name ?? r.url}
                          </div>
                          <div className="truncate font-mono text-10px leading-4 text-ss-ink-faint">
                            {r.url}
                          </div>
                        </div>
                        {active ? (
                          <Badge variant="cyan">已连接</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void activateRemote(r.url, r.name)}
                          >
                            切换
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-ss-danger hover:bg-ss-danger/10"
                          onClick={() => removeRemote(r.url)}
                        >
                          移除
                        </Button>
                      </li>
                    )
                  })}
                </ListBox>
              )}
            </div>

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

            {loading && (
              <p className="flex items-center gap-2 text-xs text-ss-ink-soft">
                <span
                  className="size-1.5 animate-pulse rounded-full bg-ss-primary"
                  aria-hidden="true"
                />
                正在读取数据包…
              </p>
            )}
            {status === 'error' && (
              <FieldError className="rounded-game border border-ss-danger/30 bg-ss-danger/10 px-3 py-2 text-ss-danger">
                {error}
              </FieldError>
            )}

            {activeSource !== null && (
              <>
                <FieldSeparator />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Unplug className="size-3.5 shrink-0 text-ss-ink-faint" aria-hidden="true" />
                    <span className="min-w-0 truncate font-mono text-xs text-ss-ink-soft">
                      {activeSource.id}
                    </span>
                  </div>
                  <Button size="sm" variant="danger" onClick={deactivate}>
                    断开当前数据源
                  </Button>
                </div>
              </>
            )}
          </div>
        </SettingsCard>

        <div className="space-y-4">
          <SettingsCard icon={SlidersHorizontal} title="阅读偏好">
            <FieldGroup>
              <Field orientation="horizontal">
                <FieldLabel htmlFor="player-name" className="font-medium">
                  主角名
                </FieldLabel>
                <div className="flex min-w-0 items-center gap-2">
                  <Input
                    id="player-name"
                    className="w-44"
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

              <Field orientation="horizontal">
                <FieldLabel className="font-medium">主角性别</FieldLabel>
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
                <FieldLabel htmlFor="honor-size" className="font-medium">
                  允许魔术字改变字号
                </FieldLabel>
                <Switch id="honor-size" checked={honorSize} onCheckedChange={setHonorSize} />
              </Field>

              <Field orientation="horizontal">
                <FieldLabel htmlFor="strip-breaks" className="font-medium">
                  移除换行
                </FieldLabel>
                <Switch id="strip-breaks" checked={stripBreaks} onCheckedChange={setStripBreaks} />
              </Field>

              <FieldSeparator />

              <Field orientation="horizontal">
                <FieldLabel htmlFor="misans-mirror" className="font-medium">
                  MiSans 镜像源
                </FieldLabel>
                <Select
                  value={miSansMirror}
                  onValueChange={(v) => setMiSansMirror(v as MiSansMirror)}
                >
                  <SelectTrigger id="misans-mirror" className="w-52 font-mono text-xs">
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
            </FieldGroup>
          </SettingsCard>

          {manifest !== null && (
            <SettingsCard
              icon={Package}
              title="数据包信息"
              badge={<Badge variant="outline">v{manifest.version}</Badge>}
            >
              <dl className="space-y-3">
                <InfoRow k="名称">{manifest.name}</InfoRow>
                <InfoRow k="包 ID">
                  <span className="font-mono text-xs">{manifest.packageId}</span>
                </InfoRow>
                <InfoRow k="能力">
                  <div className="flex flex-wrap gap-1.5">
                    {capabilities.map((cap) => (
                      <Badge key={cap} variant="outline">
                        {cap}
                      </Badge>
                    ))}
                  </div>
                </InfoRow>
              </dl>
              {manifest.attribution?.notice !== undefined && (
                <p className="mt-3 border-t border-ss-row-line pt-3 text-xs leading-relaxed text-ss-ink-faint">
                  {manifest.attribution.notice}
                </p>
              )}
            </SettingsCard>
          )}
        </div>
      </div>
    </div>
  )
}
