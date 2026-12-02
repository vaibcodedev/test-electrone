import './styles/globals.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/api/query'
import { Root } from '@/app/root'
import { installErrorReporting } from '@/api/errors'
import { configureZod } from '@shared/zod-locale'
import { applyProfileMarker } from '@/lib/platform/profile'
import { installScrollActivity } from '@/lib/motion/scroll-activity'
import { dismissSplashWhenReady } from '@/lib/platform/splash'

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
