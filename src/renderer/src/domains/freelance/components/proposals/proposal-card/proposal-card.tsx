import type { ReactElement } from 'react'
import { Award, BadgeCheck, Coins, Star } from 'lucide-react'
import { VERIFIED_HINT, type Proposal } from '@shared/domain/freelance'
import type { Currency } from '@shared/domain/crm'
import { fmtMoney, fmtNumber, mdPreview } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { sentLabel } from '../../../model/proposal-labels'

/**
 * A proposal on the pipeline kanban (RecordCard, compact, on its column's surface). Dragging is
 * `DraggableRecordCard` around it; the copy under the pointer comes without `onOpen` and `menu`. Hints are `title`s:
 * the root lifts them above the stretched link, a click on them still opens the proposal.
 */
export function ProposalCard({
  proposal: p,
  currency,
  now,
  creditsName,
  onOpen,
  menu
}: {
  proposal: Proposal
  currency: Currency
  now: number
  creditsName?: string
  onOpen?: () => void
  menu?: RecordMenuBinding
}): ReactElement {
  const credits = p.credits + p.boostCredits
  return (
    <RecordCard density="compact" accent="nested" menu={menu}>
      <RecordCard.Title
        onOpen={onOpen}
        entity={{ type: 'proposal', id: p.id }}
        className="text-body"
      >
        {p.jobTitle}
      </RecordCard.Title>
      <RecordCard.Menu onHover>
        {p.starred && (
          <span title="Сильний відгук" className="flex size-6 items-center justify-center">
            <Award role="img" aria-label="Сильний відгук" className="size-4 text-warn" />
          </span>
        )}
      </RecordCard.Menu>
      <RecordCard.Description className="wrap-anywhere">
        {mdPreview(p.jobDescription)}
      </RecordCard.Description>
      <RecordCard.Badges>
        {p.niche && (
          <Badge variant="soft" truncate>
            {p.niche}
          </Badge>
        )}
        {p.bidAmount > 0 && (
          <Badge variant="outline">
            {fmtMoney(p.bidAmount, currency)}
            {p.bidType === 'hourly' ? '/год' : ''}
          </Badge>
        )}
        {credits > 0 && (
          <Badge
            variant="outline"
            title={creditsName || undefined}
            aria-label={creditsName ? `${creditsName}: ${credits}` : undefined}
          >
            <Coins />
            {p.credits}
            {p.boostCredits > 0 && `+${p.boostCredits}`}
          </Badge>
        )}
      </RecordCard.Badges>
      {/* The time stands on the right, as on a vacancy card and in every list. */}
      <RecordCard.Meta className="justify-between">
        <span className="flex shrink-0 items-center gap-1.5">
          {/* 0 is «no rating yet» (old records): the rating is 1–5. */}
          {!!p.clientRating && (
            <span
              className="flex items-center gap-0.5"
              title="Рейтинг клієнта"
              aria-label={`Рейтинг клієнта ${fmtNumber(p.clientRating)}`}
            >
              <Star className="size-3" aria-hidden />
              {fmtNumber(p.clientRating)}
            </span>
          )}
          {p.paymentVerified && (
            <span title={VERIFIED_HINT} className="flex">
              <BadgeCheck className="size-3 text-success" aria-label="Оплату верифіковано" />
            </span>
          )}
        </span>
        <span className="ml-auto min-w-0 truncate">
          {p.sentAt ? sentLabel(p.sentAt, now) : 'не надіслано'}
        </span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
