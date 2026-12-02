import './styles/globals.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query'
import { Root } from '@/app/root'
import { installErrorReporting } from '@/lib/error-reporting'
import { configureZod } from '@shared/zod-locale'
import { applyProfileMarker } from '@/lib/profile'
import { installScrollActivity } from '@/lib/scroll-activity'
import { dismissSplashWhenReady } from '@/lib/splash'

installErrorReporting()
// Validation messages in Ukrainian (import previews, client-side checks).
configureZod()
// «Тестовий режим»: sand frame and window title from the first paint.
applyProfileMarker()
// Scrollbars stay hidden until an area actually scrolls.
installScrollActivity()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Root />
    </QueryClientProvider>
  </StrictMode>
)
dismissSplashWhenReady(queryClient)
