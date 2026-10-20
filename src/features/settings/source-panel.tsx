/**
 * 设置页 · 数据源分区。
 *
 * 三种接入方式（内置 / 远程 / 本地）是**同一件事的三个入口**，
 * 所以同在一个分区里，按「从省事到灵活」排列：
 *   1. 当前连接卡（状态 + 包信息摘要 + 重连 / 断开）—— 先回答「现在连的是什么」
 *   2. 内置数据源       —— 一点即连，零输入
 *   3. 远程 URL         —— 自备静态托管
 *   4. 本地文件夹       —— File System Access API / webkitdirectory 兜底
 *
 * 所有会改状态的按钮都走父级传下来的 `runTask`：互斥、有进度、有结果反馈。
 * 「断开」「移除」是破坏性操作，走行内 `SetConfirm` 二次确认。
 */
import { useRef, useState } from 'react'
import {
  Database,
  FolderOpen,
  Link2,
  Plug,
  RefreshCw,
  Trash2,
  Unplug,
} from 'lucide-react'

import { BUILTIN_SOURCES } from '@/core/data/builtin-sources'
import {
  createFileMapSource,
  pickLocalDirectory,
  supportsDirectoryPicker,
} from '@/core/data/sources'
import { useDataSourceStore } from '@/core/store/dataSourceStore'

import {
  SetButton,
  SetConfirm,
  SetGroupTitle,
  SetIconButton,
  SetInput,
  SetList,
  SetListItem,
  SetNotice,
  SetSection,
  SetStatusPill,
  type SetNoticeTone,
} from './ui'

type RunTask = (label: string, fn: () => Promise<unknown>) => Promise<boolean>

export function SourcePanel(props: {
  busy: boolean
  runTask: RunTask
  notice: { tone: SetNoticeTone; text: string } | null
  dismissNotice: () => void
}) {
  const remoteSources = useDataSourceStore((s) => s.remoteSources)
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const manifest = useDataSourceStore((s) => s.manifest)
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const activateRemote = useDataSourceStore((s) => s.activateRemote)
  const activate = useDataSourceStore((s) => s.activate)
  const reconnect = useDataSourceStore((s) => s.reconnect)
  const removeRemote = useDataSourceStore((s) => s.removeRemote)
  const deactivate = useDataSourceStore((s) => s.deactivate)

  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState<'disconnect' | string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canDirectory = supportsDirectoryPicker()

  const connectRemote = async (target: string, label?: string): Promise<void> => {
    const u = target.trim()
    if (u === '') return
    const ok = await props.runTask('连接', () => activateRemote(u, label))
    // 成功才清空输入框；失败保留原文，方便就地改错重试
    if (ok) {
      setUrl('')
      setName('')
    }
  }

  const connected = activeSource !== null && status === 'ready'

  return (
    <div className="space-y-4">
      <SetSection
        icon={Database}
        title="当前连接"
        aside={<SetStatusPill status={status} />}
      >
        {props.notice !== null && (
          <SetNotice
            tone={props.notice.tone}
            onDismiss={props.dismissNotice}
            className="mb-3"
          >
            {props.notice.text}
          </SetNotice>
        )}

        {connected && manifest !== null ? (
          <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ss-ink-strong">{manifest.name}</p>
              <p className="mt-0.5 truncate font-mono text-10px text-ss-ink-faint">
                {activeSource.name}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-10px text-ss-ink-faint">
                <span className="rounded-pill bg-ss-tint px-1.5 py-0.5 font-mono">
                  v{manifest.version}
                </span>
                <span className="rounded-pill bg-ss-tint px-1.5 py-0.5 font-mono">
                  schema {manifest.schemaVersion}
                </span>
                <span className="rounded-pill bg-ss-tint px-1.5 py-0.5">
                  {activeSource.kind === 'local' ? '本地' : '远程'}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <SetButton
                icon={RefreshCw}
                loading={props.busy}
                onClick={() => {
                  void props.runTask('重新加载数据包', () => reconnect())
                }}
              >
                重新加载
              </SetButton>
              <SetButton
                variant="danger"
                icon={Unplug}
                onClick={() => setConfirm('disconnect')}
              >
                断开
              </SetButton>
            </div>
          </div>
        ) : status === 'loading' ? (
          <p className="flex items-center gap-2 text-sm text-ss-ink-soft">
            <span className="size-1.5 animate-pulse rounded-pill bg-ss-primary" aria-hidden />
            正在读取数据包…
          </p>
        ) : (
          <p className="text-sm text-ss-ink-soft">
            {status === 'error' ? '连接失败，错误见下。' : '尚未连接数据包。'}
          </p>
        )}

        {status === 'error' && error !== null && (
          <SetNotice tone="error" className="mt-3">
            {error}
          </SetNotice>
        )}

        {confirm === 'disconnect' && (
          <div className="mt-3">
            <SetConfirm
              question="断开后需重新选择数据包才能继续阅读。确定断开？"
              confirmLabel="断开"
              onCancel={() => setConfirm(null)}
              onConfirm={() => {
                deactivate()
                setConfirm(null)
                props.dismissNotice()
              }}
            />
          </div>
        )}
      </SetSection>

      <SetSection icon={Plug} title="内置数据源">
        <SetList>
          {BUILTIN_SOURCES.map((b) => {
            const current = activeSource?.id === `remote:${b.url}`
            return (
              <SetListItem
                key={b.id}
                title={b.name}
                subtitle={b.url}
                current={current}
                actions={
                  current ? undefined : (
                    <SetButton
                      variant="outline"
                      loading={props.busy}
                      onClick={() => void connectRemote(b.url, b.name)}
                    >
                      连接
                    </SetButton>
                  )
                }
              />
            )
          })}
        </SetList>
      </SetSection>

      <SetSection icon={Link2} title="远程数据源">
        <div className="space-y-2.5">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              void connectRemote(url, name === '' ? undefined : name)
            }}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
              <SetInput
                aria-label="数据包根目录 URL"
                className="font-mono sm:flex-1"
                placeholder="https://…/manifest.json 所在目录"
                value={url}
                disabled={props.busy}
                onChange={(e) => setUrl(e.target.value)}
              />
              <SetInput
                aria-label="备注名（可选）"
                className="sm:w-40"
                placeholder="备注名（可选）"
                value={name}
                disabled={props.busy}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <SetButton
              type="submit"
              variant="solid"
              icon={Plug}
              loading={props.busy}
              disabled={url.trim() === ''}
              className="shrink-0 sm:px-4"
            >
              连接
            </SetButton>
          </form>

          {remoteSources.length > 0 ? (
            <div className="space-y-1.5">
              <SetGroupTitle hint={`${remoteSources.length} 条`}>已保存</SetGroupTitle>
              <SetList>
                {remoteSources.map((r) => {
                  const current = activeSource?.id === `remote:${r.url}`
                  return (
                    <SetListItem
                      key={r.url}
                      title={r.name ?? r.url}
                      subtitle={r.url}
                      current={current}
                      actions={
                        <div className="flex items-center gap-0.5">
                          {current ? undefined : (
                            <SetButton
                              variant="outline"
                              disabled={props.busy}
                              onClick={() => void connectRemote(r.url, r.name)}
                            >
                              切换
                            </SetButton>
                          )}
                          <SetIconButton
                            icon={Trash2}
                            label="移除这条数据源"
                            tone="danger"
                            onClick={() => setConfirm(r.url)}
                          />
                        </div>
                      }
                    />
                  )
                })}
              </SetList>
              {confirm !== null && confirm !== 'disconnect' && (
                <SetConfirm
                  question={`从列表移除 ${confirm}？`}
                  confirmLabel="移除"
                  tone="warning"
                  onCancel={() => setConfirm(null)}
                  onConfirm={() => {
                    removeRemote(confirm)
                    setConfirm(null)
                    props.dismissNotice()
                  }}
                />
              )}
            </div>
          ) : null}
        </div>
      </SetSection>

      <SetSection icon={FolderOpen} title="本地数据包">
        <div className="flex flex-wrap items-center gap-2">
          <SetButton
            variant="outline"
            icon={FolderOpen}
            disabled={!canDirectory || props.busy}
            onClick={() => {
              void props.runTask('打开本地数据包', async () => {
                const src = await pickLocalDirectory()
                if (src === null) throw new Error('当前浏览器不支持目录授权')
                await activate(src)
              })
            }}
          >
            选择文件夹
          </SetButton>
          <SetButton
            variant="outline"
            disabled={props.busy}
            onClick={() => fileInputRef.current?.click()}
          >
            选择文件夹（兼容模式）
          </SetButton>
          {!canDirectory && (
            <span className="text-10px text-ss-ink-faint">当前浏览器不支持目录授权，请用兼容模式</span>
          )}
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            multiple
            // @ts-expect-error 非标准属性，全平台兜底选择目录
            webkitdirectory="true"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (files.length === 0) return
              void props.runTask('读取本地数据包', () =>
                activate(createFileMapSource(files, files[0]?.name ?? '本地导入')),
              )
            }}
          />
        </div>
      </SetSection>
    </div>
  )
}
