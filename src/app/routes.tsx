import { Navigate, Route, Routes } from 'react-router-dom'

import { HeartlinkPage } from '@/features/heartlink/HeartlinkPage'
import { StylePage } from '@/features/style/StylePage'
import { HomePage } from '@/features/home/HomePage'
import { CollectionsPage } from '@/features/collections/CollectionsPage'
import { ReaderPage } from '@/features/reader/ReaderPage'
import { SearchPage } from '@/features/search/SearchPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { MainlinePage } from '@/features/mainline/MainlinePage'
import { GraphPage } from '@/features/topo/GraphPage'
import { MappingPage } from '@/features/mapping/MappingPage'

export function AppRoutes() {
  return (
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
  )
}
