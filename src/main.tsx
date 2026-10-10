import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import { ErrorBoundary } from '@/app/ErrorBoundary'
import { AppShell } from '@/app/AppShell'
import { AppProviders } from '@/app/providers'
import { AppRoutes } from '@/app/routes'
import { SourceAutoLoader } from '@/app/SourceAutoLoader'
import 'virtual:pwa-register'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <ErrorBoundary>
      <BrowserRouter>
        <AppShell>
          <AppRoutes />
        </AppShell>
        <SourceAutoLoader />
      </BrowserRouter>
      </ErrorBoundary>
    </AppProviders>
  </StrictMode>,
)

