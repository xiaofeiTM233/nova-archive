import { ArrowRight, BookOpen, ChevronRight, Database, GitBranch, Library, Orbit, Route, Search, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'

import { pageTitle, READER_TITLE } from '@/app/nav-items'
import { useDataSourceStore } from '@/core/store/data-source-store'
import { AssetImage } from '@/core/ui/primitives/asset-image'
import { PageBanner } from '@/core/ui/primitives/page-banner'

// 阅读器不属于顶栏分区，名称直接取自阅读页使用的常量。
const DIRECTORY = [
  { to: '/reader', label: READER_TITLE, asset: 'zs_soldier_main_handbook1', icon: BookOpen },
  { to: '/heartlink', label: pageTitle('/heartlink'), asset: 'zs_openfunc_Phone', icon: Smartphone },
  { to: '/mainline', label: pageTitle('/mainline'), asset: 'zs_openfunc_Mainline', icon: Route },
  { to: '/graph', label: pageTitle('/graph'), asset: 'zs_soldier_reward_chess', icon: GitBranch },
] as const

const STATUS = {
  idle: { text: '未连接', dot: 'bg-ss-ink-soft' },
  loading: { text: '连接中', dot: 'bg-amber-500' },
  ready: { text: '已连接', dot: 'bg-emerald-600' },
  error: { text: '连接失败', dot: 'bg-ss-danger' },
} as const

// 星盘仅作封面装饰，素材离线时保留轮廓，不影响阅读入口。
function ArchiveEmblem() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute top-1/2 -right-24 grid size-80 -translate-y-1/2 place-items-center opacity-20 sm:right-0 sm:opacity-90 lg:right-12">
      <div className="absolute inset-0 rounded-full border border-dashed border-white/30" />
      <div className="absolute inset-5 rounded-full border border-white/40" />
      <div className="absolute inset-16 rotate-45 border border-ss-cyan/50" />
      <div className="absolute inset-16 rotate-12 border border-white/25" />
      <span className="absolute top-5 left-1/2 size-2 -translate-y-1/2 rounded-full bg-ss-gold" />
      <AssetImage name="zs_soldier_main_techtree" className="relative size-28 object-contain" fallback={<Orbit className="size-24 text-ss-gold" strokeWidth={1} />} />
    </div>
  )
}

// 数据包详情与连接状态分开呈现，以便重新连接时仍能识别当前数据包。
function SourcePanel() {
  const manifest = useDataSourceStore((s) => s.manifest)
  const status = useDataSourceStore((s) => s.status)
  const { text, dot } = STATUS[status]

  return (
    <section className="flex min-w-0 flex-col rounded-game border border-ss-card-border bg-ss-tint p-5 text-ss-ink shadow-game sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Database aria-hidden className="size-4" />数据源</h2>
        <span role="status" className="flex items-center gap-1.5 text-xs"><span className={`size-2 rounded-pill ${dot}`} />{text}</span>
      </div>
      {manifest && (
        <div className="mt-4 border-t border-ss-card-border pt-4">
          <h3 className="text-lg font-bold wrap-anywhere">{manifest.name}</h3>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            {[
              ['版本', manifest.version], ['Schema', manifest.schemaVersion], ['语言', manifest.locales.join(' / ')],
              ['篇目', manifest.capabilities.stories ? '有' : '无'], ['短信', manifest.capabilities.phone ? '有' : '无'],
              ['说话人', manifest.capabilities.speakers ? '有' : '无'],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0"><dt className="text-ss-ink-soft">{label}</dt><dd className="mt-0.5 font-medium wrap-anywhere">{value}</dd></div>
            ))}
          </dl>
        </div>
      )}
      <div className="mt-auto pt-4">
        <Link to="/settings" className="inline-flex min-h-11 items-center gap-2 rounded-card text-sm font-semibold text-ss-primary-deep hover:underline focus-visible:outline-2">
          {status === 'ready' ? '管理数据源' : '配置数据源'}<ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    </section>
  )
}

// 首页先提供浏览与查找两个入口，再按目录列出专项视图。
export function HomePage() {
  const status = useDataSourceStore((s) => s.status)
  const manifest = useDataSourceStore((s) => s.manifest)
  // 未连接时拿不到能力表，先保留全部入口，避免心链随连接状态一起消失。
  const directory = DIRECTORY.filter(({ to }) => status !== 'ready' || to !== '/heartlink' || manifest?.capabilities.phone === true)
  return (
    <div className="space-y-4">
      <PageBanner title={pageTitle('/')} />
      <section className="relative isolate overflow-hidden rounded-game border border-white/25 bg-linear-to-br from-ss-deep via-ss-deep-2 to-ss-primary p-6 text-white shadow-game sm:p-10">
        <ArchiveEmblem />
        <div className="relative">
          <p className="flex items-center gap-3 font-mono text-xs tracking-widest text-ss-cyan-soft"><span className="h-px w-8 bg-ss-cyan" />NOVA ARCHIVE</p>
          <h2 className="my-5 text-3xl leading-tight font-bold tracking-wide sm:text-5xl">星塔旅人<span className="block text-ss-gold">剧情档案</span></h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/library" className="inline-flex min-h-11 items-center gap-2 rounded-card bg-ss-gold px-4 font-semibold text-ss-deep hover:bg-ss-gold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Library aria-hidden className="size-4" />{pageTitle('/library')}<ArrowRight aria-hidden className="size-4" /></Link>
            <Link to="/search" className="inline-flex min-h-11 items-center gap-2 rounded-card border border-white/50 bg-ss-deep/60 px-4 font-semibold hover:bg-ss-deep focus-visible:outline-2 focus-visible:outline-offset-2"><Search aria-hidden className="size-4" />{pageTitle('/search')}</Link>
          </div>
        </div>
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <nav aria-labelledby="home-directory" className="overflow-hidden rounded-game border border-ss-card-border bg-ss-card text-ss-ink shadow-game">
          <h2 id="home-directory" className="flex items-center gap-2 border-b border-ss-row-line px-5 py-4 font-semibold"><span className="h-4 w-1 bg-ss-primary" />剧情目录</h2>
          <div className="grid gap-px bg-ss-row-line sm:grid-cols-2">
            {directory.map(({ to, label, asset, icon: Icon }, index) => (
              <Link key={to} to={to} className="group flex items-center gap-3 bg-ss-card px-5 py-4 transition-colors hover:bg-ss-tint focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ss-primary">
                <span className="grid size-12 shrink-0 place-items-center rounded-card bg-ss-tint"><AssetImage name={asset} className="max-h-9 max-w-9 object-contain" fallback={<Icon aria-hidden className="size-5 text-ss-primary" />} /></span>
                <span><span aria-hidden className="block font-mono text-10px tracking-widest text-ss-ink-soft">0{index + 1}</span><span className="font-semibold">{label}</span></span>
                <ChevronRight aria-hidden className="ml-auto size-4 text-ss-ink-soft group-hover:text-ss-primary" />
              </Link>
            ))}
          </div>
        </nav>
        <SourcePanel />
      </div>
    </div>
  )
}
