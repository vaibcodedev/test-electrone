import type { ReactElement } from 'react'
import { AppShell } from '@/components/layouts/app-shell'
import { IdleDialog, TimerPill } from '@/components/common/record/timer'
import { AiChatToggle, ChatLayout } from '@/domains/ai-chat/components/chat-layout'
import { CommandPalette } from '@/domains/search/components/command-palette'
import { QuickAddDialog } from '@/domains/quick-add/components/quick-add-dialog'
import { ExtensionPairDialog } from '@/domains/settings/components/extension-pair-dialog'
import { useRoutePreload } from '@/hooks/nav/use-route-preload'
import { DomainOverlays } from './domain-overlays'
import { WARM_PATHS } from './navigation'

/**
 * The window: the domain-free layout (AppShell) with what the application domains add to it — the AI chat beside
 * the page and its toggle in the title bar, the running timer and its «Вас не було» question, the search palette, quick add, the extension's pairing question and
 * the hosts of the domain manifests. app/ is the composition root, so it alone may import domains for this.
 */
export function Shell(): ReactElement {
  // Page chunks start loading on the way to a link and, for the most visited sections, in idle time.
  useRoutePreload(WARM_PATHS)
  return (
    <AppShell
      Frame={ChatLayout}
      titleBarEnd={
        <>
          {/* The running timer, seen from every page. */}
          <TimerPill />
          <AiChatToggle />
        </>
      }
      overlays={
        <>
          <CommandPalette />
          <QuickAddDialog />
          {/* «Під’єднати до Vault» from the browser extension: main brings the window up with this question. */}
          <ExtensionPairDialog />
          {/* «Вас не було N хв»: the timer ran while nobody was at the computer. */}
          <IdleDialog />
          <DomainOverlays />
        </>
      }
    />
  )
}
