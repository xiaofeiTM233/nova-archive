/**
 * 设置页。
 *
 * 结构：页首 `PageBanner`（标题取自顶栏 tab，见 ui-spec §12.11）
 * → 左侧分区导航 + 右侧分区面板（窄屏导航变横排胶囊）。
 *
 * 分区（按「用户想改什么」切，而不是按代码模块切）：
 *   source   数据源   —— 接哪个包：内置 / 远程 / 本地，以及连接状态与断开
 *   reading  阅读偏好 —— 主角名与性别、台词渲染开关
 *   font     字体     —— 粗体族 MiSans 的镜像源与加载状态
 *   storage  存储     —— 离线缓存用量与清理
 *   about    数据包   —— 当前包的身份、能力与来源声明
 *
 * 旧版把这三件事压进「左卡 + 右卡」两栏，接入方式被切成三段、
 * 危险操作直接生效、没有操作反馈；本版拆成独立分区，每区只做一件事，
 * 数据源操作全部走 `beginTask`（并发保护 + 结果反馈 + 行内二次确认）。
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import { Database, HardDrive, Info, SlidersHorizontal, Type } from 'lucide-react'

import { pageTitle } from '@/app/nav-items'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { useDataSourceStore } from '@/core/store/dataSourceStore'
import { cn } from '@/lib/cn'

import { AboutPanel } from './about-panel'
import { FontPanel } from './font-panel'
import { useTransientNotice } from './hooks'
import { ReadingPanel } from './reading-panel'
import { SourcePanel } from './source-panel'
import { StoragePanel } from './storage-panel'

/** 分区定义。`icon` 同时用在左侧导航与窄屏横向胶囊上。 */
const SECTIONS = [
  { id: 'source', label: '数据源', icon: Database },
  { id: 'reading', label: '阅读偏好', icon: SlidersHorizontal },
  { id: 'font', label: '字体', icon: Type },
  { id: 'storage', label: '存储', icon: HardDrive },
  { id: 'about', label: '数据包', icon: Info },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

export function SettingsPage() {
  const [active, setActive] = useState<SectionId>('source')
  const status = useDataSourceStore((s) => s.status)
  const manifest = useDataSourceStore((s) => s.manifest)
  // 页级反馈：错误常驻（不自动消失），成功短暂
  const { notice, show, dismiss } = useTransientNotice()

  /**
   * 数据源相关任务的统一入口：并发保护 + 统一反馈。
   * 返回 `true/false` 让调用方决定「成功后要不要清空输入框」这类收尾动作。
   */
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)
  const runTask = useCallback(
    async (label: string, fn: () => Promise<unknown>): Promise<boolean> => {
      if (busyRef.current) return false
      busyRef.current = true
      setBusy(true)
      try {
        await fn()
        show('success', `${label}成功`)
        return true
      } catch (err) {
        show('error', `${label}失败：${err instanceof Error ? err.message : String(err)}`)
        return false
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [show],
  )

  const sectionNode = useMemo(() => {
    switch (active) {
      case 'source':
        return <SourcePanel busy={busy} runTask={runTask} notice={notice} dismissNotice={dismiss} />
      case 'reading':
        return <ReadingPanel />
      case 'font':
        return <FontPanel />
      case 'storage':
        return <StoragePanel notice={notice} dismissNotice={dismiss} showNotice={show} />
      case 'about':
        return <AboutPanel />
    }
  }, [active, busy, runTask, notice, dismiss, show])

  return (
    <div className="space-y-4">
      <PageBanner
        title={pageTitle('/settings')}
        actions={
          <span className="text-10px text-white/55">
            {status === 'ready' && manifest !== null ? manifest.name : '未连接数据包'}
          </span>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* 分区导航：≥lg 竖排（选中=深蓝斜切旗标，同游戏侧栏）；<lg 横排胶囊可横滑 */}
        <nav
          aria-label="设置分区"
          className={cn(
            '-mx-4 flex snap-x gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:w-44 lg:shrink-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0',
          )}
        >
          {SECTIONS.map((s) => {
            const Icon = s.icon
            const on = s.id === active
            return (
              <button
                key={s.id}
                type="button"
                aria-current={on ? 'true' : undefined}
                onClick={() => setActive(s.id)}
                className={cn(
                  'flex shrink-0 snap-start items-center gap-2 whitespace-nowrap px-3 py-1.5 text-sm transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ss-cyan',
                  on
                    ? 'rounded-pill bg-ss-primary-deep font-semibold text-white shadow-game lg:rounded-r-pill lg:rounded-l-none lg:pl-4 lg:[transform:skewX(-8deg)]'
                    : 'rounded-pill bg-white/12 text-white/70 hover:bg-white/20 hover:text-white',
                )}
              >
                {/* 斜切容器内的内容反向斜切，保持字正 */}
                <span className={cn('flex items-center gap-2', on && 'lg:[transform:skewX(8deg)]')}>
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {s.label}
                </span>
              </button>
            )
          })}
        </nav>

        <div className="min-w-0 flex-1">{sectionNode}</div>
      </div>
    </div>
  )
}
