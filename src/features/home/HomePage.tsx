import { Link } from 'react-router-dom'

import { BookOpen, GitBranch, Library, Route, Search, Smartphone } from 'lucide-react'

import { pageTitle, READER_TITLE, type NavRoute } from '@/app/nav-items'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { AssetImage } from '@/core/ui/primitives/asset-image'
import { GamePanel, GamePanelHeader, GamePanelTitle } from '@/core/ui/primitives/game-panel'
import { PageBanner } from '@/core/ui/primitives/page-banner'

/**
 * 首页（重制版）。自定义排版：深色 Hero 横幅 + 数据包速览 + 功能 Bento 网格。
 * 规则约束（docs/ui-spec.md）：
 * - §12.11：PageBanner 标题与卡片标题一律走 pageTitle()，一字不差；
 * - §12.10：不加解说性文案，只保留功能状态文本与控件标签；
 * - 素材全部经 ennead API 按名加载（AssetImage），仓库不内置任何游戏图片；
 * - 不新增自定义令牌，尺寸/圆角/投影沿用已登记 token（§11，cn.ts 无需改动）。
 */

/**
 * 功能入口：图标素材名已对 ennead 实测存在；缺失时自动回退 Lucide 图标。
 *
 * 标题在模块初始化时算好，而不是渲染时再调 `pageTitle(to)`：`/reader` 已不是导航分区
 * （不占 tab，只是跳转目的页），`pageTitle('/reader')` 会抛「未登记的导航项」并把首页整页打挂。
 * 阅读器标题的单一来源是 `READER_TITLE`（与阅读页页首标题同一个常量），不是自拟文案。
 */
const FEATURES: readonly {
  to: NavRoute | '/reader'
  label: string
  asset: string
  icon: typeof Library
}[] = [
  { to: '/library', label: pageTitle('/library'), asset: 'zs_sf_encyclopedia', icon: Library },
  { to: '/reader', label: READER_TITLE, asset: 'zs_soldier_main_handbook1', icon: BookOpen },
  { to: '/heartlink', label: pageTitle('/heartlink'), asset: 'zs_openfunc_Phone', icon: Smartphone },
  { to: '/mainline', label: pageTitle('/mainline'), asset: 'zs_openfunc_Mainline', icon: Route },
  { to: '/graph', label: pageTitle('/graph'), asset: 'zs_soldier_reward_chess', icon: GitBranch },
  { to: '/search', label: pageTitle('/search'), asset: 'zs_openfunc_TraceHunt', icon: Search },
]

const STATUS_TEXT: Record<'idle' | 'loading' | 'ready' | 'error', string> = {
  idle: '未连接',
  loading: '连接中',
  ready: '已连接',
  error: '连接失败',
}

const STATUS_DOT: Record<'idle' | 'loading' | 'ready' | 'error', string> = {
  idle: 'bg-white/40',
  loading: 'bg-amber-400',
  ready: 'bg-emerald-400',
  error: 'bg-ss-danger',
}

export function HomePage() {
  const manifest = useDataSourceStore((s) => s.manifest)
  const status = useDataSourceStore((s) => s.status)

  return (
    <div className="space-y-6">
      <PageBanner title={pageTitle('/')} />

      {/* ── Hero：深色横幅，logo 与标题同侧，右侧数据源状态 + CTA ── */}
      <section className="relative overflow-hidden rounded-game border border-white/15 bg-gradient-to-br from-ss-deep via-ss-deep-2 to-[#5c85cf] p-6 shadow-game animate-fade-in sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-pill bg-ss-cyan/15 blur-2xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 left-1/3 size-52 rounded-pill bg-ss-gold/10 blur-2xl"
        />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 sm:gap-5">
            {/* 站点 logo：zs 主界面科技树图标素材（ennead），缺失回退文字徽标 */}
            <span className="grid size-16 shrink-0 place-items-center rounded-game bg-white/10 ring-1 ring-white/20 backdrop-blur-sm sm:size-20">
              <AssetImage
                name="zs_soldier_main_techtree"
                alt=""
                className="size-12 rounded-card sm:size-16"
                fallback={
                  <span className="text-xl font-bold tracking-widest text-ss-gold">NA</span>
                }
              />
            </span>
            <div className="min-w-0">
              <h2 className="text-2xl font-semibold tracking-wide text-white sm:text-3xl">
                星塔旅人 <span className="text-ss-gold">剧情档案</span>
              </h2>
              <p className="mt-1 text-10px font-medium tracking-[0.3em] text-white/50">
                NOVA ARCHIVE · STELLA SORA
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-row flex-wrap items-center gap-3 sm:flex-col sm:items-end">
            <span className="inline-flex items-center gap-2 rounded-pill border border-white/15 bg-white/10 px-3 py-1 text-xs text-white/85">
              <span className={`size-2 rounded-pill ${STATUS_DOT[status]}`} />
              {manifest ? manifest.name : STATUS_TEXT[status]}
            </span>
            <Link
              to="/settings"
              className="rounded-game border border-ss-cyan/60 bg-ss-cyan/15 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-ss-cyan/25 active:scale-95"
            >
              {status === 'ready' ? '管理数据源' : '去配置数据源'} →
            </Link>
          </div>
        </div>
      </section>

      {/* ── 数据包速览：仅在已连接时出现 ── */}
      {manifest !== null && (
        <GamePanel className="animate-rise-in">
          <GamePanelHeader>
            <GamePanelTitle>当前数据包</GamePanelTitle>
            <span className="text-xs text-ss-ink-faint">v{manifest.version}</span>
          </GamePanelHeader>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 p-4 text-sm sm:grid-cols-3">
            <Info label="名称" value={manifest.name} />
            <Info label="Schema" value={String(manifest.schemaVersion)} />
            <Info label="语言" value={manifest.locales.join(' / ')} />
            <Info label="篇目" value={manifest.capabilities.stories ? '有' : '无'} />
            <Info label="短信" value={manifest.capabilities.phone ? '有' : '无'} />
            <Info label="说话人" value={manifest.capabilities.speakers ? '有' : '无'} />
          </div>
        </GamePanel>
      )}

      {/* ── 功能 Bento：图标素材（ennead）+ 标题 ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => {
          const Icon = f.icon
          return (
            <Link key={f.to} to={f.to} className="group">
              <GamePanel className="flex h-full flex-col p-4 transition-colors group-hover:border-ss-primary">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-card bg-ss-tint-deep ring-1 ring-ss-card-border">
                    {/* 素材原始比例不一（如 60×52），只用 max-* 约束、不强制 1:1，避免压扁 */}
                    <AssetImage
                      name={f.asset}
                      alt=""
                      className="max-h-9 max-w-9 object-contain"
                      fallback={<Icon className="size-5 text-ss-primary" aria-hidden />}
                    />
                  </span>
                  <h3 className="min-w-0 truncate text-sm font-medium text-ss-ink">
                    {f.label}
                  </h3>
                </div>
                <span className="mt-auto pt-3 text-xs text-ss-ink-faint opacity-0 transition-opacity group-hover:opacity-100">
                  进入 →
                </span>
              </GamePanel>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="shrink-0 text-xs text-ss-ink-faint">{label}</span>
      <span className="min-w-0 truncate text-ss-ink">{value}</span>
    </div>
  )
}
