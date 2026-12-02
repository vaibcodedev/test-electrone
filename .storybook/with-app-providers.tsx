import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import type { Decorator } from '@storybook/react-vite'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'

/** Providers the app mounts at its root (app/root.tsx, main.tsx), with a fresh query cache per story. */
export const withAppProviders: Decorator = (Story): ReactElement => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } }
  })
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TooltipProvider delayDuration={350}>
          <Story />
          <Toaster />
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  )
}
