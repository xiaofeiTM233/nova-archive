import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { HeartlinkPage } from '@/features/heartlink/HeartlinkPage'
import { StylePage } from '@/features/style/StylePage'
import { HomePage } from '@/features/home/HomePage'
import { LibraryPage } from '@/features/library/LibraryPage'
import { ReaderPage } from '@/features/reader/ReaderPage'
import { SearchPage } from '@/features/search/SearchPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { TopoMapPage } from '@/features/topo/TopoMapPage'

// 单篇分支 DAG 按需加载（含 SVG 布局逻辑，非首屏必需）
const BranchGraphPage = lazy(() =>
  import('@/features/branch-graph/BranchGraphPage').then((m) => ({ default: m.BranchGraphPage })),
)

export function AppRoutes() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-ss-ink-soft">加载中…</p>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/reader" element={<ReaderPage />} />
        <Route path="/heartlink" element={<HeartlinkPage />} />
        <Route path="/graph" element={<TopoMapPage />} />
        <Route path="/branch" element={<BranchGraphPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/style" element={<StylePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
