import { memo, type ReactElement } from 'react'
import type { Platform, Proposal } from '@shared/domain/freelance'
import { fmtMoney, fmtPercent } from '@/lib/format/format'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/layouts/page'
import { NewProposalButton } from '../../proposals/new-proposal-button'
import { platformTabs, type PlatformTab } from '../../../model/platform-tabs'

/**
 * The header of a platform's page: its dot and name, the fee (and the credit price), «+ Відгук» on «Відгуки» and the
 * tab row. Memo: opening another proposal (?open=) draws the page again, not this. Stands inside the page's `Tabs`.
 */
export const PlatformHeader = memo(function PlatformHeader({
  platform,
  tab,
  newOpen,
  onNewOpenChange,
  onCreated
}: {
  platform: Platform
  tab: PlatformTab
  newOpen: boolean
  onNewOpenChange: (open: boolean) => void
  onCreated: (proposal: Proposal) => void
}): ReactElement {
  return (
    <PageHeader
      title={
        <span className="flex items-center gap-3">
          <span
            className="size-3 shrink-0 rounded-full"
            style={{ background: platform.color ?? 'var(--muted-foreground)' }}
          />
          {platform.name}
        </span>
      }
      subtitle={
        platform.archived
          ? 'В архіві'
          : `Типова комісія ${fmtPercent(platform.defaultFeePercent)}${platform.creditsName ? ` · ${platform.creditsName} — ${fmtMoney(platform.creditPrice, platform.currency)} за одиницю` : ''}`
      }
      actions={
        tab === 'proposals' && (
          <NewProposalButton
            platform={platform}
            open={newOpen}
            onOpenChange={onNewOpenChange}
            onCreated={onCreated}
          />
        )
      }
    >
      <TabsList className="w-fit">
        {platformTabs(platform).map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </PageHeader>
  )
})
