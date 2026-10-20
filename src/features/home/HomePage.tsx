import { Link } from 'react-router-dom'

import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'
import { useDataSourceStore } from '@/core/store/dataSourceStore'

const FEATURES = [
  { to: '/library', title: '剧情档案库', desc: '主线 / 角色个人剧情 / 活动 / 秘闻 / 委托对话等 9 大类目录浏览。', phase: 'Phase 1' },
  { to: '/reader', title: '剧情阅读器', desc: '打字机台词、标题卡、场景卡、选项分支与回放。', phase: 'Phase 1' },
  { to: '/heartlink', title: 'Heartlink 短信', desc: '高度还原游戏内手机心链界面，pm 剧本的短信视图。', phase: 'Phase 2' },
  { to: '/search', title: '全文检索', desc: '句级检索，命中任意台词可直接跳转回放。', phase: 'Phase 3' },
] as const

export function HomePage() {
  const manifest = useDataSourceStore((s) => s.manifest)
  const status = useDataSourceStore((s) => s.status)

  return (
    <div className="space-y-6">
      <PageBanner title="首页" description="纯文本剧情站：主线全章节拓扑、分支抉择回放与 Heartlink 短信模拟。" />

      <GamePanel className="p-6">
        <h2 className="text-2xl font-semibold tracking-wide text-ss-ink">
          星塔旅人 <span className="text-ss-primary">剧情档案</span>
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ss-ink-soft">
          本软件不内置任何游戏数据——请先在「设置」中导入本地数据包或配置远程数据源。
        </p>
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
                <h3 className="text-sm font-medium text-ss-ink">{f.title}</h3>
                <span className="text-xs text-ss-ink-faint">{f.phase}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ss-ink-soft">{f.desc}</p>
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
