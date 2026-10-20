import { Link } from 'react-router-dom'

import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { pageTitle, type NavRoute } from '@/app/nav-items'
import { useDataSourceStore } from '@/core/store/dataSourceStore'

/**
 * 首页功能入口卡。标题不在这里写死——直接取该路由在顶栏的 tab 标签：
 * 否则会出现首页叫「剧情阅读器」、顶栏与页首叫「阅读器」的一页两名
 * （见 docs/ui-spec.md §12.11）。
 */
const FEATURES: readonly { to: NavRoute; phase: string }[] = [
  { to: '/library', phase: 'Phase 1' },
  { to: '/reader', phase: 'Phase 1' },
  { to: '/heartlink', phase: 'Phase 2' },
  { to: '/search', phase: 'Phase 3' },
]

export function HomePage() {
  const manifest = useDataSourceStore((s) => s.manifest)
  const status = useDataSourceStore((s) => s.status)

  return (
    <div className="space-y-6">
      <PageBanner title={pageTitle('/')} />

      <GamePanel className="p-6">
        <h2 className="text-2xl font-semibold tracking-wide text-ss-ink">
          星塔旅人 <span className="text-ss-primary">剧情档案</span>
        </h2>
        <div className="mt-4 flex items-center gap-3">
          <Link
            to="/settings"
            className="rounded-game border border-ss-primary/70 bg-ss-tint px-4 py-2 text-sm text-ss-primary transition-colors hover:border-ss-primary"
          >
            {status === 'ready' ? '管理数据源' : '去配置数据源 →'}
          </Link>
        </div>
      </GamePanel>

      {manifest !== null && (
        <GamePanel>
          <GamePanelHeader>
            <GamePanelTitle>当前数据包</GamePanelTitle>
            <span className="text-xs text-ss-ink-faint">v{manifest.version}</span>
          </GamePanelHeader>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 p-4 text-sm sm:grid-cols-3">
            <Info label="名称" value={manifest.name} />
            <Info label="schemaVersion" value={String(manifest.schemaVersion)} />
            <Info label="语言" value={manifest.locales.join(' / ')} />
            <Info label="篇目" value={manifest.capabilities.stories ? '已收录' : '无'} />
            <Info label="短信" value={manifest.capabilities.phone ? '已收录' : '无'} />
            <Info label="说话人表" value={manifest.capabilities.speakers ? '已收录' : '无'} />
          </div>
        </GamePanel>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <Link key={f.to} to={f.to} className="group">
            <GamePanel className="h-full p-4 transition-colors group-hover:border-ss-primary">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-medium text-ss-ink">{pageTitle(f.to)}</h3>
                <span className="text-xs text-ss-ink-faint">{f.phase}</span>
              </div>
            </GamePanel>
          </Link>
        ))}
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-xs text-ss-ink-faint">{label}</span>
      <span className="text-ss-ink">{value}</span>
    </div>
  )
}
