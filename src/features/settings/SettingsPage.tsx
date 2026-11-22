/**
 * 设置页。
 *
 * 结构：页首 `PageBanner`（标题取自顶栏 tab，见 ui-spec §12.11，不带右侧数据包名）
 * → 左侧分区导航（`SideTabs`，与游戏侧栏同款）+ 右侧分区面板（窄屏导航变横排可横滑）。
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
import { useCallback, useMemo, useState } from 'react'

import { pageTitle } from '@/app/nav-items'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { SideTabs } from '@/core/ui/primitives/side-tabs'

import { AboutPanel } from './about-panel'
import { FontPanel } from './font-panel'
import { BLOCKED, useSingleFlight, useTransientNotice } from './hooks'
import { ReadingPanel } from './reading-panel'
import { SourcePanel } from './source-panel'
import { StoragePanel } from './storage-panel'

// 分区只有名称：导航与风格页的分类同款，标签本身就是全部信息
const SECTIONS = [
  { value: 'source', label: '数据源' },
  { value: 'reading', label: '阅读偏好' },
  { value: 'font', label: '字体' },
  { value: 'storage', label: '存储' },
  { value: 'about', label: '数据包' },
] as const

type SectionId = (typeof SECTIONS)[number]['value']

export function SettingsPage() {
  const [active, setActive] = useState<SectionId>('source')
  // 页级反馈：错误常驻（不自动消失），成功短暂
  const { notice, show, dismiss } = useTransientNotice()

  /**
   * 数据源相关任务的统一入口：并发保护 + 统一反馈。
   * 返回 `true/false` 让调用方决定「成功后要不要清空输入框」这类收尾动作。
   */
  const { busy, run } = useSingleFlight()
  const runTask = useCallback(
    async (label: string, fn: () => Promise<unknown>): Promise<boolean> => {
      const result = await run(async () => {
        try {
          await fn()
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          show('error', `${label}失败：${message}`)
          return false
        }
        show('success', `${label}成功`)
        return true
      })
      return result === BLOCKED ? false : result
    },
    [run, show],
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
      <PageBanner title={pageTitle('/settings')} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* 分区导航与风格页的分类同款：≥lg 竖排定宽，<lg 横排可横滑 */}
        <SideTabs
          ariaLabel="设置分区"
          items={SECTIONS}
          value={active}
          onChange={setActive}
          className="-mx-4 w-auto flex-row gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:w-44 lg:shrink-0 lg:flex-col lg:gap-2.5 lg:overflow-visible lg:px-0 lg:pb-0"
        />

        <div className="min-w-0 flex-1">{sectionNode}</div>
      </div>
    </div>
  )
}
