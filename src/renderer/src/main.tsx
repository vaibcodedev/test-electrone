import './styles/globals.css'
import { StrictMode, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query'
import { router } from '@/app/router'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { TextMenu } from '@/features/text-menu/text-menu'
import { useApplyTheme } from '@/hooks/use-theme'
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

function Root(): ReactElement {
  useApplyTheme()
  return (
    <TooltipProvider delayDuration={350}>
      <RouterProvider router={router} />
      <Toaster />
      {/* Right click on text, in both windows (main and quick add). */}
      <TextMenu />
    </TooltipProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Root />
    </QueryClientProvider>
  </StrictMode>
)
dismissSplashWhenReady(queryClient)
