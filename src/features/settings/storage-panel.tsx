/**
 * 设置页 · 存储分区。
 *
 * 数据包 JSON（manifest / 目录树 / 剧本 / 检索索引）落在 IndexedDB（`nova-archive`），
 * 素材 PNG / 字体 / 数据包响应落在 Service Worker 的 Cache Storage，两者共同构成离线内容。
 * 这里回答两个问题：**占了多少**、**怎么清**。
 *
 * 清理分三档，破坏性从低到高，全部走行内二次确认：
 *   - 清当前数据源缓存：只删 `{sourceId}:*` 前缀，换源后重新下载即可
 *   - 清全部缓存：IndexedDB 三个 store 与三个运行时 Cache Storage 一起清，
 *     阅读进度与设置不受影响（它们在 localStorage）；应用壳预缓存保留，断网仍能打开
 *   - 清阅读进度：只清 `readerStore.progress`，不动缓存与偏好
 *
 * 统计是异步的：挂载与换源后各扫一次（放进宏任务，避免 effect 体内同步 setState），
 * 清理后再扫一次，三条路径都走 `refresh`。
 */
import { useCallback, useEffect, useState } from 'react'
import { DatabaseZap, HardDrive, Trash2 } from 'lucide-react'

import {
  cacheClearAll,
  cacheClearSource,
  cacheStats,
  clearRuntimeCaches,
  runtimeCacheStats,
  type CacheStats,
  type RuntimeCacheStats,
} from '@/core/data/cache'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { useReaderStore } from '@/core/store/reader-store'
import { cn } from '@/lib/cn'

import {
  SetButton,
  SetConfirm,
  SetMeter,
  SetNotice,
  SetRow,
  SetSection,
  SetTag,
  type SetNoticeTone,
} from './ui'

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let v = bytes
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i += 1
  }
  return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}

type PendingAction = 'source' | 'all' | 'progress' | null

export function StoragePanel(props: {
  notice: { tone: SetNoticeTone; text: string } | null
  dismissNotice: () => void
  showNotice: (tone: SetNoticeTone, text: string) => void
}) {
  const activeSource = useDataSourceStore((s) => s.activeSource)
  const progressCount = useReaderStore((s) => Object.keys(s.progress).length)
  const clearProgress = useReaderStore((s) => s.clearProgress)
  const [stats, setStats] = useState<CacheStats | null>(null)
  const [runtime, setRuntime] = useState<RuntimeCacheStats | null>(null)
  const [scanning, setScanning] = useState(true)
  const [pending, setPending] = useState<PendingAction>(null)
  const [working, setWorking] = useState(false)

  const refresh = useCallback(async () => {
    setScanning(true)
    const [next, nextRuntime] = await Promise.all([cacheStats(), runtimeCacheStats()])
    setStats(next)
    setRuntime(nextRuntime)
    setScanning(false)
  }, [])

  // 首帧已以 `scanning=true` 呈现；effect 里只启动异步扫描，不同步置状态。
  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(t)
  }, [refresh, activeSource?.id])

  const run = async (label: string, fn: () => Promise<void>): Promise<void> => {
    setWorking(true)
    try {
      await fn()
      await refresh()
      props.showNotice('success', `${label}完成`)
    } catch (err) {
      props.showNotice('error', `${label}失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setWorking(false)
      setPending(null)
    }
  }

  const runtimeEntries = runtime?.entries ?? 0
  const bytes = (stats?.approxBytes ?? 0) + (runtime?.bytes ?? 0)
  const total = (stats?.total ?? 0) + runtimeEntries

  return (
    <div className="space-y-4">
      <SetSection
        icon={HardDrive}
        title="离线缓存"
        aside={
          scanning ? (
            <SetTag>统计中…</SetTag>
          ) : (
            <SetTag>{stats === null ? '不可用' : 'IndexedDB'}</SetTag>
          )
        }
      >
        {props.notice !== null && (
          <SetNotice tone={props.notice.tone} onDismiss={props.dismissNotice} className="mb-3">
            {props.notice.text}
          </SetNotice>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xl font-bold tabular-nums text-ss-ink-strong">
              {scanning ? '—' : formatBytes(bytes)}
            </span>
            <span className="text-10px text-ss-ink-faint">估算占用</span>
          </div>
          <SetMeter
            segments={[
              { value: stats?.bytes.kv ?? 0, tone: 'kv' },
              { value: stats?.bytes.stories ?? 0, tone: 'stories' },
              { value: stats?.bytes.search ?? 0, tone: 'search' },
            ]}
          />
          {/* 四个分项各带自己的字节数：只说条数看不出「谁占空间」 */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-10px text-ss-ink-soft sm:grid-cols-4">
            {[
              { label: '元数据', count: stats?.kv ?? 0, size: stats?.bytes.kv, dot: 'bg-ss-primary' },
              { label: '已缓存篇目', count: stats?.stories ?? 0, size: stats?.bytes.stories, dot: 'bg-ss-cyan' },
              { label: '检索索引', count: stats?.search ?? 0, size: stats?.bytes.search, dot: 'bg-ss-ink-faint' },
              { label: '阅读进度', count: progressCount, size: undefined, dot: 'bg-ss-tint-deep' },
              {
                label: '运行时缓存',
                count: runtimeEntries,
                size: runtime?.bytes,
                dot: 'bg-ss-gold',
              },
            ].map((item) => (
              <div key={item.label} className="min-w-0">
                <div className="flex items-center gap-1 truncate">
                  <span aria-hidden className={cn('size-1.5 shrink-0 rounded-pill', item.dot)} />
                  {item.label}
                </div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-sm font-semibold tabular-nums text-ss-ink-strong">
                    {item.count}
                  </span>
                  {item.size !== undefined && !scanning && (
                    <span className="truncate tabular-nums text-ss-ink-faint">
                      {formatBytes(item.size)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
          {stats === null && !scanning && <SetNotice tone="warning">本地缓存不可用。</SetNotice>}
          {runtime !== null && !runtime.available && !scanning && (
            <SetNotice tone="warning">
              浏览器未提供运行时缓存统计，素材与字体占用未计入。
            </SetNotice>
          )}
        </div>

        <div className="mt-3 border-t border-ss-row-line pt-3">
          <SetRow label="当前数据源" divided={false}>
            <SetButton
              icon={DatabaseZap}
              disabled={activeSource === null || working || pending !== null}
              onClick={() => setPending('source')}
            >
              清理缓存
            </SetButton>
          </SetRow>
          <SetRow label="全部数据包">
            <SetButton
              variant="danger"
              icon={Trash2}
              disabled={working || pending !== null || total === 0}
              onClick={() => setPending('all')}
            >
              清空缓存
            </SetButton>
          </SetRow>
          <SetRow label="阅读进度">
            <SetButton
              variant="danger"
              icon={Trash2}
              disabled={working || pending !== null || progressCount === 0}
              onClick={() => setPending('progress')}
            >
              清空进度
            </SetButton>
          </SetRow>
        </div>

        {pending === 'source' && activeSource !== null && (
          <div className="mt-3">
            <SetConfirm
              question={`清理 ${activeSource.name} 的本地缓存？`}
              confirmLabel="清理缓存"
              tone="warning"
              onCancel={() => setPending(null)}
              onConfirm={() => {
                const id = activeSource.id
                void run('清理当前数据源缓存', () => cacheClearSource(id))
              }}
            />
          </div>
        )}
        {pending === 'all' && (
          <div className="mt-3">
            <SetConfirm
              question="清空全部离线缓存？阅读进度与设置不受影响。"
              confirmLabel="清空缓存"
              onCancel={() => setPending(null)}
              onConfirm={() =>
                void run('清空全部缓存', async () => {
                  await Promise.all([cacheClearAll(), clearRuntimeCaches()])
                })
              }
            />
          </div>
        )}
        {pending === 'progress' && (
          <div className="mt-3">
            <SetConfirm
              question={`清空 ${progressCount} 篇的阅读进度？此操作不可恢复。`}
              confirmLabel="清空进度"
              onCancel={() => setPending(null)}
              onConfirm={() => {
                // `clearProgress` 是单篇 API：先取快照再逐篇删，避免边遍历边改 state
                const ids = Object.keys(useReaderStore.getState().progress)
                for (const id of ids) clearProgress(id)
                props.showNotice('success', '阅读进度已清空')
                setPending(null)
              }}
            />
          </div>
        )}
      </SetSection>
    </div>
  )
}
