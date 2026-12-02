import type { ReactElement } from 'react'
import { AppShell } from '@/components/layouts/app-shell'
import { AiChatToggle, ChatLayout } from '@/domains/ai-chat/components/chat-layout'
import { CommandPalette } from '@/domains/search/components/command-palette'
import { QuickAddDialog } from '@/domains/quick-add/components/quick-add-dialog'
import { ExtensionPairDialog } from '@/domains/settings/components/extension-pair-dialog'
import { DomainOverlays } from './domain-overlays'

/**
 * The window: the domain-free layout (AppShell) with what the application domains add to it — the AI chat beside
 * the page and its toggle in the title bar, the search palette, quick add, the extension's pairing question and
 * the hosts of the domain manifests. app/ is the composition root, so it alone may import domains for this.
 */
export function Shell(): ReactElement {
  return (
    <AppShell
      Frame={ChatLayout}
      titleBarEnd={<AiChatToggle />}
      overlays={
        <>
          <CommandPalette />
          <QuickAddDialog />
          {/* «Під’єднати до Vault» from the browser extension: main brings the window up with this question. */}
          <ExtensionPairDialog />
          <DomainOverlays />
        </>
      }
    />
  )
}
