import type { ReactElement } from 'react'
import { RouterProvider } from 'react-router'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { TextMenu } from '@/features/text-menu/text-menu'
import { useApplyTheme } from '@/hooks/ui/use-theme'
import { router } from './router'

export function Root(): ReactElement {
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
