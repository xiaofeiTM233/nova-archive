/**
 * 设置页 · 数据源分区。
 *
 * 内置源与远程源**在同一张表里**：内置源只是「地址不可改、不可删」的行，
 * 用户不需要理解「内置 / 远程」这套内部区分就能取消掉重复的账户式列表。
 *
 * 版式（从「现在连的是什么」往下走）：
 *   1. 当前连接（状态 + 包信息摘要 + 重新加载 / 断开）
 *   2. 数据源表（一行一条，行内编辑名称与地址，行尾连接 / 编辑 / 还原 / 删除）
 *   3. 本地数据包（目录授权 / webkitdirectory 兜底）
 *
 * 所有会改状态的按钮都走父级传下来的 `runTask`：互斥、有进度、有结果反馈。
 * 「断开」「删除」是破坏性操作，走行内 `SetConfirm` 二次确认。
 */
import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Database,
  FolderOpen,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Unplug,
} from 'lucide-react'

import { BUILTIN_SOURCES } from '@/core/data/sources/builtin'
import {
  createFileMapSource,
  pickLocalDirectory,
  restoreLocalDirectory,
  supportsDirectoryPicker,
} from '@/core/data/sources'
import {
  isSameEntry,
  selectEntries,
  useDataSourceStore,
  type SourceEntry,
} from '@/core/store/data-source-store'

import {
  CurrentBadge,
  DataRow,
  DataTable,
  EditField,
  RowActions,
  type SourceColumn,
} from './data-table'
import {
  SetButton,
  SetConfirm,
  SetIconButton,
  SetNotice,
  SetSection,
  SetStatusPill,
  SetTag,
  type SetNoticeTone,
} from './ui'

type RunTask = (label: string, fn: () => Promise<unknown>) => Promise<boolean>

/** 表头与轨道宽度：名称 / 地址 / 当前 / 操作。窄屏不看轨道，退化成两列卡片。 */
const COLUMNS: readonly SourceColumn[] = [
  { key: 'name', label: '名称' },
  { key: 'url', label: '地址', wide: true },
  { key: 'state', label: '状态' },
]
const TRACK = 'minmax(7rem,0.7fr) minmax(0,2.4fr) 4.5rem 7.5rem'

/** 编辑态草稿。`url` 与 `name` 都先存字符串，保存时才归一化。 */
interface Draft {
  url: string
  name: string
}

/** 空地址时把输入框标红，不弹全局错误。 */
const EMPTY_URL = '地址不能为空'

export function SourcePanel(props: {
  busy: boolean
  runTask: RunTask
  notice: { tone: SetNoticeTone; text: string } | null
  dismissNotice: () => void
}) {
  const remoteSources = useDataSourceStore((s) => s.remoteSources)
  const builtinOverrides = useDataSourceStore((s) => s.builtinOverrides)
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const manifest = useDataSourceStore((s) => s.manifest)
  const status = useDataSourceStore((s) => s.status)
  const error = useDataSourceStore((s) => s.error)
  const activateRemote = useDataSourceStore((s) => s.activateRemote)
  const activateBuiltin = useDataSourceStore((s) => s.activateBuiltin)
  const activateLocal = useDataSourceStore((s) => s.activateLocal)
  const reconnect = useDataSourceStore((s) => s.reconnect)
  const addRemote = useDataSourceStore((s) => s.addRemote)
  const renameRemote = useDataSourceStore((s) => s.renameRemote)
  const updateRemoteUrl = useDataSourceStore((s) => s.updateRemoteUrl)
  const removeRemote = useDataSourceStore((s) => s.removeRemote)
  const setBuiltinOverride = useDataSourceStore((s) => s.setBuiltinOverride)
  const deactivate = useDataSourceStore((s) => s.deactivate)
  const queryClient = useQueryClient()

  const entries = selectEntries(remoteSources, builtinOverrides)
  // 编辑态的键：远程源用 url，内置源用 `builtinId`
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({ url: '', name: '' })
  const [editingInvalid, setEditingInvalid] = useState(false)
  const [dropped, setDropped] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<
    null | { kind: 'disconnect' } | { kind: 'remove'; entry: SourceEntry }
  >(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canDirectory = supportsDirectoryPicker()

  const keyOf = (e: SourceEntry): string => e.builtinId ?? e.url
  const presetOf = (e: SourceEntry) => BUILTIN_SOURCES.find((b) => b.id === e.builtinId)
  const isChanged = (e: SourceEntry): boolean => {
    if (e.builtinId === undefined) return false
    const preset = presetOf(e)
    return preset !== undefined && (e.url !== preset.url || (e.name ?? preset.name) !== preset.name)
  }

  const connect = (e: SourceEntry): Promise<boolean> =>
    props.runTask('连接', () =>
      e.builtinId !== undefined ? activateBuiltin(e.builtinId) : activateRemote(e.url, e.name),
    )

  const stopEdit = () => {
    setEditingKey(null)
    setEditingInvalid(false)
  }

  const beginEdit = (e: SourceEntry) => {
    setConfirm(null)
    setDropped(null)
    setEditingInvalid(false)
    setEditingKey(keyOf(e))
    setDraft({ url: e.url, name: e.name ?? '' })
  }

  const commitEdit = (e: SourceEntry) => {
    const url = draft.url.trim()
    const name = draft.name.trim()
    if (url === '') {
      setEditingInvalid(true)
      return
    }
    if (e.builtinId !== undefined) {
      const preset = presetOf(e)
      // 与出厂值完全一致时删除覆盖，避免留下「看起来一样但存了一份」的脏数据
      if (preset !== undefined && url === preset.url && (name === '' || name === preset.name)) {
        setBuiltinOverride(e.builtinId, undefined)
      } else {
        setBuiltinOverride(e.builtinId, { url, name: name === '' ? undefined : name })
      }
    } else if (url !== e.url) {
      // 远程源允许改地址；改成另一条已存在的地址时 store 会合并掉旧键
      updateRemoteUrl(e.url, url)
      renameRemote(url, name)
      const stillThere = selectEntries(
        useDataSourceStore.getState().remoteSources,
        useDataSourceStore.getState().builtinOverrides,
      ).some((x) => x.builtinId === undefined && x.url === url)
      setDropped(stillThere ? null : `地址与已有条目重复，已合并为一条：${name === '' ? url : name}`)
    } else {
      renameRemote(url, name)
    }
    stopEdit()
  }

  const addNew = () => {
    setConfirm(null)
    setDropped(null)
    setEditingInvalid(false)
    setEditingKey('new')
    setDraft({ url: '', name: '' })
  }

  const commitNew = () => {
    const url = draft.url.trim()
    if (url === '') {
      setEditingInvalid(true)
      return
    }
    addRemote(url, draft.name.trim() === '' ? undefined : draft.name.trim())
    stopEdit()
  }

  const connected = activeSource !== null && status === 'ready'

  return (
    <div className="space-y-4">
      <SetSection icon={Database} title="当前连接" aside={<SetStatusPill status={status} />}>
        {props.notice !== null && (
          <SetNotice tone={props.notice.tone} onDismiss={props.dismissNotice} className="mb-3">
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
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <SetTag>v{manifest.version}</SetTag>
                <SetTag>schema {manifest.schemaVersion}</SetTag>
                <SetTag>{activeSource.kind === 'local' ? '本地' : '远程'}</SetTag>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <SetButton
                icon={RefreshCw}
                loading={props.busy}
                onClick={() => {
                  void props.runTask('重新加载数据包', async () => {
                    await reconnect()
                    // manifest 换了之后，目录树/剧本/拓扑/检索都是按旧包取的，
                    // 不失效就会继续显示旧内容（这些 query 的 staleTime 是 Infinity）
                    await queryClient.invalidateQueries()
                  })
                }}
              >
                重新加载
              </SetButton>
              <SetButton
                variant="danger"
                icon={Unplug}
                onClick={() => setConfirm({ kind: 'disconnect' })}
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

        {confirm?.kind === 'disconnect' && (
          <div className="mt-3">
            <SetConfirm
              question="断开后需重新连接数据包才能继续阅读。确定断开？"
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

      <SetSection
        icon={Link2}
        title="数据源"
        aside={
          <span className="flex items-center gap-1.5">
            <SetTag>{entries.length} 条</SetTag>
            <SetButton icon={Plus} variant="solid" disabled={props.busy} onClick={addNew}>
              添加
            </SetButton>
          </span>
        }
      >
        {dropped !== null && (
          <SetNotice tone="warning" onDismiss={() => setDropped(null)} className="mb-3">
            {dropped}
          </SetNotice>
        )}

        <DataTable columns={COLUMNS} trackTemplate={TRACK} label="数据源列表">
          {entries.map((e) => {
            const key = keyOf(e)
            const editing = editingKey === key
            const current = isSameEntry(e, activeSource)
            const preset = presetOf(e)
            const editable = e.readonly !== true
            const changed = isChanged(e)
            return (
              <DataRow
                key={key}
                columns={COLUMNS}
                current={current}
                editing={editing}
                invalid={editingInvalid}
                onSave={() => commitEdit(e)}
                onCancel={stopEdit}
                cells={[
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={
                        current
                          ? 'truncate text-sm font-semibold text-ss-primary'
                          : 'truncate text-sm font-medium text-ss-ink-strong'
                      }
                    >
                      {e.name ?? e.url}
                    </span>
                    {changed && <SetTag>已修改</SetTag>}
                  </span>,
                  <span className="truncate font-mono text-10px text-ss-ink-faint">{e.url}</span>,
                  <CurrentBadge current={current} />,
                ]}
                editor={[
                  <EditField
                    key="name"
                    label="名称"
                    value={draft.name}
                    autoFocus
                    placeholder={preset?.name ?? '备注名（可选）'}
                    onChange={(v) => setDraft((d) => ({ ...d, name: v }))}
                    onSubmit={() => commitEdit(e)}
                    onCancel={stopEdit}
                  />,
                  <EditField
                    key="url"
                    label="地址"
                    mono
                    value={draft.url}
                    placeholder="https://…/manifest.json 所在目录"
                    invalid={editingInvalid}
                    invalidHint={EMPTY_URL}
                    onChange={(v) => {
                      setEditingInvalid(false)
                      setDraft((d) => ({ ...d, url: v }))
                    }}
                    onSubmit={() => commitEdit(e)}
                    onCancel={stopEdit}
                  />,
                  <CurrentBadge key="state" current={current} />,
                ]}
                actions={
                  <RowActions>
                    {current ? (
                      <span className="w-full px-1 text-right text-10px text-ss-ink-faint">—</span>
                    ) : (
                      <SetButton
                        variant="outline"
                        loading={props.busy}
                        onClick={() => void connect(e)}
                        aria-label={`连接到 ${e.name ?? e.url}`}
                      >
                        连接
                      </SetButton>
                    )}
                    <SetIconButton
                      icon={Pencil}
                      label={`编辑 ${e.name ?? e.url}`}
                      onClick={() => beginEdit(e)}
                    />
                    {changed ? (
                      <SetIconButton
                        icon={RotateCcw}
                        label={`把 ${e.name ?? e.url} 恢复为出厂地址`}
                        onClick={() => {
                          setBuiltinOverride(e.builtinId ?? '', undefined)
                          if (editing) stopEdit()
                        }}
                      />
                    ) : null}
                    {editable ? (
                      <SetIconButton
                        icon={Trash2}
                        label={`删除 ${e.name ?? e.url}`}
                        tone="danger"
                        onClick={() => setConfirm({ kind: 'remove', entry: e })}
                      />
                    ) : null}
                  </RowActions>
                }
              />
            )
          })}

          {editingKey === 'new' && (
            <DataRow
              columns={COLUMNS}
              editing
              invalid={editingInvalid}
              onSave={commitNew}
              onCancel={stopEdit}
              cells={[]}
              editor={[
                <EditField
                  key="name"
                  label="名称"
                  value={draft.name}
                  placeholder="备注名（可选）"
                  onChange={(v) => setDraft((d) => ({ ...d, name: v }))}
                  onSubmit={commitNew}
                  onCancel={stopEdit}
                />,
                <EditField
                  key="url"
                  label="地址"
                  mono
                  autoFocus
                  value={draft.url}
                  placeholder="https://…/manifest.json 所在目录"
                  invalid={editingInvalid}
                  invalidHint={EMPTY_URL}
                  onChange={(v) => {
                    setEditingInvalid(false)
                    setDraft((d) => ({ ...d, url: v }))
                  }}
                  onSubmit={commitNew}
                  onCancel={stopEdit}
                />,
                <span key="state" className="text-10px text-ss-ink-faint">
                  新条目
                </span>,
              ]}
              actions={null}
            />
          )}
        </DataTable>

        {confirm?.kind === 'remove' && (
          <div className="mt-2">
            <SetConfirm
              question={`删除 ${confirm.entry.name ?? confirm.entry.url}？${
                isSameEntry(confirm.entry, activeSource) ? '当前正在使用，删除后断开。' : ''
              }`}
              confirmLabel="删除"
              tone="warning"
              onCancel={() => setConfirm(null)}
              onConfirm={() => {
                removeRemote(confirm.entry.url)
                setConfirm(null)
                props.dismissNotice()
              }}
            />
          </div>
        )}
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
                await activateLocal(src)
              })
            }}
          >
            选择文件夹
          </SetButton>
          <SetButton
            variant="outline"
            disabled={props.busy || !canDirectory}
            onClick={() => {
              void props.runTask('恢复上次数据包', async () => {
                const src = await restoreLocalDirectory()
                if (src === null) throw new Error('没有可恢复的本地目录，或读取权限已失效，请重新选择文件夹')
                await activateLocal(src)
              })
            }}
          >
            恢复上次目录
          </SetButton>
          <SetButton
            variant="outline"
            disabled={props.busy}
            onClick={() => fileInputRef.current?.click()}
          >
            选择文件夹（兼容模式）
          </SetButton>
          {!canDirectory && (
            <span className="text-10px text-ss-ink-faint">
              当前浏览器不支持目录授权，请用兼容模式
            </span>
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
                activateLocal(createFileMapSource(files)),
              )
            }}
          />
        </div>
      </SetSection>
    </div>
  )
}
