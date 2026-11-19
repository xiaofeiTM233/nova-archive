import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { HeartlinkPage } from '@/features/heartlink/HeartlinkPage'
import { StylePage } from '@/features/style/StylePage'
import { HomePage } from '@/features/home/HomePage'
import { CollectionsPage } from '@/features/collections/CollectionsPage'

/**
 * 低频页按需加载，把首屏包从 719kB 降下来。
 *
 * 首页 / 档案库 / 心链保持静态导入：三者是入口页，也是顶栏一级导航里最常点的，
 * 拆出去只会把等待从启动搬到点击上。阅读器、主线、线路图、检索、映射、设置、风格
 * 都是「点进来才用」的目的页，各自的解释器、拓扑布局、角色表都可以延后到那次点击。
 */
const ReaderPage = lazy(() =>
  import('@/features/reader/ReaderPage').then((m) => ({ default: m.ReaderPage })),
)
const SearchPage = lazy(() =>
  import('@/features/search/SearchPage').then((m) => ({ default: m.SearchPage })),
)
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const MainlinePage = lazy(() =>
  import('@/features/mainline/MainlinePage').then((m) => ({ default: m.MainlinePage })),
)
const GraphPage = lazy(() =>
  import('@/features/topo/GraphPage').then((m) => ({ default: m.GraphPage })),
)
const MappingPage = lazy(() =>
  import('@/features/mapping/MappingPage').then((m) => ({ default: m.MappingPage })),
)

// 分块加载期间的占位：只占一行，避免整个应用壳（顶栏 / 背景）跟着闪一下
function RouteFallback() {
  return (
    <p className="flex items-center gap-2 py-10 text-sm text-ss-ink-soft">
      <span className="size-1.5 animate-pulse rounded-pill bg-ss-primary" aria-hidden />
      载入中…
    </p>
  )
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/library" element={<CollectionsPage />} />
        <Route path="/reader" element={<ReaderPage />} />
        <Route path="/heartlink" element={<HeartlinkPage />} />
        <Route path="/mainline" element={<MainlinePage />} />
        <Route path="/graph" element={<GraphPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/mapping" element={<MappingPage />} />
        <Route path="/style" element={<StylePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
