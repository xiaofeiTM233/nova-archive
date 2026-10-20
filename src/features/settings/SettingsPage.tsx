import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { BUILTIN_SOURCES } from '@/core/data/builtin-sources'
import { MISANS_MIRRORS, type MiSansMirror } from '@/core/fonts/mirrors'
import { useFontStore } from '@/core/store/fontStore'
import { useReaderStore } from '@/core/store/readerStore'
import {
  createFileMapSource,
  pickLocalDirectory,
  supportsDirectoryPicker,
} from '@/core/data/sources'
import { useDataSourceStore } from '@/core/store/dataSourceStore'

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

  return (
    <div className="space-y-4">
      <PageBanner title="设置 · 数据源" description="数据完全外置：导入本地数据包，或连接远程数据源地址。" />

      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>内置数据源</GamePanelTitle>
          <span className="text-xs text-ss-ink-faint">仅预置地址，数据本身仍完全外置</span>
        </GamePanelHeader>
        <ul className="divide-y divide-ss-row-line">
          {BUILTIN_SOURCES.map((b) => {
            const active = activeSource?.id === `remote:${b.url}`
            const saved = remoteSources.some((r) => r.url === b.url)
            return (
              <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-ss-ink-strong">{b.name}</div>
                  <div className="truncate text-xs text-ss-ink-faint">
                    <span className="font-mono">{b.url}</span> · {b.note}
                  </div>
                </div>
                {active ? (
                  <span className="shrink-0 rounded-pill bg-ss-cyan-soft px-3 py-1 text-xs font-bold text-ss-cyan-deep">
                    已连接
                  </span>
                ) : (
                  <Button
                    size="sm"
                    disabled={status === 'loading'}
                    onClick={() => void activateRemote(b.url, b.name)}
                  >
                    {saved ? '切换' : '连接'}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      </GamePanel>

      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>远程数据源</GamePanelTitle>
        </GamePanelHeader>
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="min-w-64 flex-1 rounded-game border border-ss-card-border bg-ss-deep px-3 py-2 text-sm text-ss-ink placeholder:text-ss-ink-faint"
              placeholder="数据包根目录 URL（manifest.json 所在目录）"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <input
              className="w-36 rounded-game border border-ss-card-border bg-ss-deep px-3 py-2 text-sm text-ss-ink placeholder:text-ss-ink-faint"
              placeholder="备注名（可选）"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button
              size="sm"
              disabled={url.trim() === '' || status === 'loading'}
              onClick={() => {
                void activateRemote(url, name || undefined)
                setUrl('')
                setName('')
              }}
            >
              连接
            </Button>
          </div>
          {remoteSources.length > 0 && (
            <ul className="divide-y divide-ss-card-border/60">
              {remoteSources.map((r) => {
                const active = activeSource?.id === `remote:${r.url}`
                return (
                  <li key={r.url} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <div className="min-w-0">
                      <div className={active ? 'text-ss-primary' : 'text-ss-ink'}>
                        {r.name ?? r.url}
                      </div>
                      <div className="truncate text-xs text-ss-ink-faint">{r.url}</div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {!active && (
                        <Button size="sm" variant="ghost" onClick={() => void activateRemote(r.url, r.name)}>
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
      </GamePanel>

      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>阅读偏好</GamePanelTitle>
        </GamePanelHeader>
        <div className="space-y-3 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-ss-ink">主角名（替换 ==PLAYER_NAME== 占位符）</label>
            <input
              className="w-40 rounded-game border border-ss-card-border bg-ss-tint px-3 py-1.5 text-ss-ink placeholder:text-ss-ink-faint"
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
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              className="size-4 accent-ss-primary"
              checked={honorSize}
              onChange={(e) => setHonorSize(e.target.checked)}
            />
            <span className="text-ss-ink">
              允许魔术字改变字号
              <span className="ml-1.5 text-xs text-ss-ink-faint">&lt;size=N&gt; 关闭后按正文字号显示</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              className="size-4 accent-ss-primary"
              checked={stripBreaks}
              onChange={(e) => setStripBreaks(e.target.checked)}
            />
            <span className="text-ss-ink">
              移除换行
              <span className="ml-1.5 text-xs text-ss-ink-faint">==RT== / &lt;br&gt; 不再断行，连接为整段</span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-ss-ink">主角性别</span>
            <ToggleGroup
              type="single"
              value={playerGender}
              onValueChange={(v) => {
                if (v === 'female' || v === 'male') setPlayerGender(v)
              }}
              className="rounded-pill border border-ss-card-border bg-ss-tint p-0.5"
            >
              <ToggleGroupItem value="female" size="sm" className="px-3 py-0">
                女（她）
              </ToggleGroupItem>
              <ToggleGroupItem value="male" size="sm" className="px-3 py-0">
                男（他）
              </ToggleGroupItem>
            </ToggleGroup>
            <span className="text-xs text-ss-ink-faint">
              ==SEXn== 代词取词：她/他、姐姐/哥哥……（词表来自数据包）
            </span>
          </div>
        </div>
      </GamePanel>

      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>字体</GamePanelTitle>
          <span className="text-xs text-ss-ink-faint">粗体族用游戏同款 MiSans，按需从 CDN 加载</span>
        </GamePanelHeader>
        <div className="space-y-3 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-ss-ink" htmlFor="misans-mirror">
              MiSans 镜像源
            </label>
            <Select value={miSansMirror} onValueChange={(v) => setMiSansMirror(v as MiSansMirror)}>
              <SelectTrigger id="misans-mirror" className="h-8 min-w-52 text-xs">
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
          </div>
          <p className="text-xs leading-relaxed text-ss-ink-faint">
            切换后立即生效，选择会保存在本机。各镜像内容一致，只是线路不同——
            国内网络通常 <span className="font-mono">cdn.jsdmirror.cn</span> 最快，
            访问不了时换一个即可；字体加载失败时粗体自动退回系统字体，不影响阅读。
          </p>
        </div>
      </GamePanel>

      <GamePanel>
        <GamePanelHeader>
          <GamePanelTitle>本地数据包</GamePanelTitle>
        </GamePanelHeader>
        <div className="flex flex-wrap items-center gap-3 p-4 text-sm">
          {canDirectory ? (
            <Button
              onClick={() => {
                void pickLocalDirectory().then((src) => {
                  if (src !== null) void activate(src)
                })
              }}
            >
              选择文件夹（目录授权）
            </Button>
          ) : (
            <span className="text-xs text-ss-ink-faint">
              当前浏览器不支持目录授权，请使用下方「选择文件夹」兜底。
            </span>
          )}
          <Button variant="ghost" onClick={() => fileInputRef.current?.click()}>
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
          {activeSource !== null && (
            <Button variant="ghost" onClick={deactivate}>
              断开当前数据源
            </Button>
          )}
        </div>
      </GamePanel>

      {status === 'loading' && (
        <GamePanel className="p-4 text-sm text-ss-ink-soft">正在读取数据包…</GamePanel>
      )}
      {status === 'error' && (
        <GamePanel className="p-4">
          <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-ss-danger">
            {error}
          </p>
        </GamePanel>
      )}
      {manifest !== null && (
        <GamePanel>
          <GamePanelHeader>
            <GamePanelTitle>数据包信息</GamePanelTitle>
            <span className="text-xs text-ss-ink-faint">{activeSource?.id}</span>
          </GamePanelHeader>
          <div className="space-y-1 p-4 text-sm text-ss-ink-soft">
            <p>
              <span className="text-ss-ink-faint">名称：</span>
              {manifest.name} <span className="text-xs">v{manifest.version}</span>
            </p>
            <p>
              <span className="text-ss-ink-faint">包 ID：</span>
              <span className="font-mono text-xs">{manifest.packageId}</span>
            </p>
            <p>
              <span className="text-ss-ink-faint">能力：</span>
              {Object.entries(manifest.capabilities)
                .filter(([, v]) => v)
                .map(([k]) => k)
                .join(' / ')}
            </p>
            {manifest.attribution?.notice !== undefined && (
              <p className="text-xs text-ss-ink-faint">{manifest.attribution.notice}</p>
            )}
          </div>
        </GamePanel>
      )}
    </div>
  )
}
