/**
 * 设置页 · 数据包分区（只读）。
 *
 * 回答「我连的这包是什么、有多少内容、完不完整」：
 *   - 身份：名称 / 版本 / schema / 游戏版本 / 生成时间 / 来源声明
 *   - 规模：分类数、篇目数、章节数（按分类折算）——数字来自**目录树**而非清单
 *   - 能力：manifest.capabilities 九项，缺失的能力会直接导致某个功能不可用
 *   - 诊断：数据包 `diagnostics.json` 的生成期登记 + `data-source-store` 的运行时告警
 *
 * 全部只读：修复是打包侧的事，这里只负责让用户看得见。
 */
import { AlertTriangle, CircleCheck, FolderTree, Package, Sparkles } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'

import type { DataPackageManifest } from '@/core/data/types'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { useCollectionTree } from '@/core/queries/useLibrary'

import { SetGroupTitle, SetNotice, SetSection, SetTag } from './ui'

const DATE_FMT = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function fmtDate(iso: string | undefined): string {
  if (iso === undefined || iso === '') return '—'
  const t = new Date(iso)
  return Number.isNaN(t.getTime()) ? iso : DATE_FMT.format(t)
}

/**
 * 能力项显示名。键 → 名称。
 * 只列名称：缺席的后果写进 `title`，不铺在界面上（ui-spec §12.10 禁解释性说明文案）。
 */
const CAPABILITY_LABEL: Record<keyof DataPackageManifest['capabilities'], string> = {
  stories: '剧情',
  phone: '心链',
  speakers: '说话人',
  avgCharacter: '角色原表',
  contacts: '联系人',
  sexWords: '性别代词',
  commandSchema: '指令字典',
  assets: '资源映射',
  search: '检索索引',
  branches: '分支图',
}

function Stat(props: { label: string; value: number | string; unit?: string }) {
  return (
    <div className="rounded-game border border-ss-card-border bg-ss-tint/40 px-3 py-2">
      <div className="text-10px text-ss-ink-faint">{props.label}</div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="text-lg font-bold tabular-nums leading-none text-ss-ink-strong">
          {props.value}
        </span>
        {props.unit !== undefined && <span className="text-10px text-ss-ink-faint">{props.unit}</span>}
      </div>
    </div>
  )
}

export function AboutPanel() {
  const manifest = useDataSourceStore((s) => s.manifest)
  const runtimeDiagnostics = useDataSourceStore((s) => s.diagnostics)
  const source = useDataSourceStore((s) => s.activeSource)
  const { collections } = useCollectionTree()
  // 数据包自带的生成期诊断（diagnostics.json），与运行时告警合并展示
  const packageDiagnosticsQ = useQuery({
    queryKey: ['diagnostics', source?.id ?? 'none'],
    queryFn: () => source!.getDiagnostics!(),
    enabled: source?.getDiagnostics !== undefined,
  })
  const diagnostics = [...(packageDiagnosticsQ.data?.items ?? []), ...runtimeDiagnostics]

  // 诊断里 info 级是正常埋点，只有 warn/error 才算「告警」
  const warnings = diagnostics.filter((d) => d.level !== 'info').length

  if (manifest === null) {
    return (
      <div className="rounded-game border border-dashed border-white/25 px-4 py-12 text-center">
        <Package className="mx-auto size-7 text-white/45" aria-hidden />
        <p className="mt-2 text-sm text-white/70">未连接数据包</p>
        <p className="mt-1 text-10px text-white/45">选择数据源后显示</p>
      </div>
    )
  }

  const storyCount = collections.reduce((s, c) => s + c.storyCount, 0)
  const chapterCount = collections.reduce(
    (s, c) => s + (c.grouping === 'chapter' || c.grouping === 'activity-period' ? c.groups.length : 0),
    0,
  )
  const caps = Object.entries(manifest.capabilities) as Array<
    [keyof DataPackageManifest['capabilities'], boolean]
  >
  const attr = manifest.attribution

  return (
    <div className="space-y-4">
      <SetSection
        icon={Package}
        title="数据包"
        aside={
          warnings === 0 ? (
            <SetTag tone="on">
              <CircleCheck className="size-2.5" aria-hidden /> 无告警
            </SetTag>
          ) : (
            <SetTag>
              <AlertTriangle className="size-2.5" aria-hidden /> {warnings} 项告警
            </SetTag>
          )
        }
      >
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h3 className="text-base font-bold text-ss-ink-strong">{manifest.name}</h3>
          <SetTag>v{manifest.version}</SetTag>
          <SetTag>schema {manifest.schemaVersion}</SetTag>
          {manifest.gameVersion !== undefined && <SetTag>游戏 {manifest.gameVersion}</SetTag>}
        </div>

        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {[
            ['包 ID', manifest.packageId],
            ['生成时间', fmtDate(manifest.generatedAt)],
            ['默认语言', manifest.defaultLocale],
            ['可用语言', manifest.locales.join(' / ')],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0 border-b border-ss-row-line/60 pb-1.5">
              <dt className="text-10px text-ss-ink-faint">{k}</dt>
              <dd className="truncate font-mono text-xs text-ss-ink-strong" title={v}>
                {v}
              </dd>
            </div>
          ))}
        </dl>

        {attr !== undefined && (
          <div className="mt-3 rounded-game bg-ss-tint/60 px-3 py-2 text-10px leading-relaxed text-ss-ink-soft">
            {attr.notice !== undefined && <p className="whitespace-pre-wrap">{attr.notice}</p>}
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
              {attr.sourceName !== undefined && <span>来源：{attr.sourceName}</span>}
              {attr.license !== undefined && <span>许可：{attr.license}</span>}
              {attr.sourceUrl !== undefined && (
                <a
                  href={attr.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-ss-primary underline decoration-dotted underline-offset-2 hover:text-ss-primary-deep"
                >
                  项目主页
                </a>
              )}
            </p>
          </div>
        )}
      </SetSection>

      <SetSection icon={FolderTree} title="内容规模">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="分类" value={collections.length} unit="个" />
          <Stat label="篇目" value={storyCount} unit="篇" />
          <Stat label="章节" value={chapterCount} unit="章" />
          <Stat label="语言" value={manifest.locales.length} unit="种" />
        </div>
        {collections.length > 0 && (
          <div className="mt-3">
            <SetGroupTitle>按分类</SetGroupTitle>
            <ul className="space-y-1">
              {collections.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-2 border-b border-ss-row-line/60 pb-1 text-xs last:border-b-0"
                >
                  <span className="min-w-0 flex-1 truncate text-ss-ink-soft" title={c.title}>
                    {c.title}
                  </span>
                  <span className="shrink-0 tabular-nums text-ss-ink-faint">{c.groups.length} 组</span>
                  <span className="w-12 shrink-0 text-right font-semibold tabular-nums text-ss-ink-strong">
                    {c.storyCount}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </SetSection>

      <SetSection icon={Sparkles} title="能力">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
          {caps.map(([key, on]) => {
            const label = CAPABILITY_LABEL[key]
            return (
              <li key={key} className="flex items-center gap-1.5 text-xs" title={on ? '已提供' : '未提供'}>
                <span
                  aria-hidden
                  className={
                    on
                      ? 'block size-1.5 shrink-0 rounded-pill bg-emerald-500'
                      : 'block size-1.5 shrink-0 rounded-pill bg-ss-ink-faint'
                  }
                />
                <span className={on ? 'text-ss-ink-strong' : 'text-ss-ink-faint line-through'}>
                  {label}
                </span>
              </li>
            )
          })}
        </ul>
      </SetSection>

      {diagnostics.length > 0 && (
        <SetSection icon={AlertTriangle} title="诊断">
          {warnings === 0 ? (
            <p className="text-xs text-ss-ink-soft">
              仅有 {diagnostics.length} 条提示级登记，没有告警。
            </p>
          ) : (
            <SetNotice tone="warning">
              <ul className="list-disc space-y-1 pl-4">
                {diagnostics
                  .filter((d) => d.level !== 'info')
                  .slice(0, 20)
                  .map((d, i) => (
                    <li key={i} className="break-words">
                      <code className="mr-1 font-mono text-10px text-ss-ink-faint">{d.code}</code>
                      {d.message}
                      {d.storyId !== undefined && (
                        <span className="ml-1 text-10px text-ss-ink-faint">· {d.storyId}</span>
                      )}
                    </li>
                  ))}
              </ul>
            </SetNotice>
          )}
        </SetSection>
      )}
    </div>
  )
}
