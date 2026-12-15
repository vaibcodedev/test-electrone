import type { ReactElement } from 'react'
import { BadgeCheck } from 'lucide-react'
import {
  PROPOSAL_COUNT_LABEL,
  PROPOSAL_COUNTS,
  proposalCountOf,
  proposalInputSchema,
  type Platform,
  type Proposal,
  type ProposalPatch,
  VERIFIED_HINT
} from '@shared/domain/freelance'
import { limitsOf, rangesOf } from '@/lib/form/limits'
import { NumberField } from '@/components/common/form/number-field'
import { TextField } from '@/components/common/form/text-field'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { BucketField } from '@/components/common/form/bucket-field'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CountryCombobox } from '@/components/common/form/country-combobox'

const PROPOSAL_L = limitsOf(proposalInputSchema)
const R = rangesOf(proposalInputSchema)

/** «Клієнт»: who posted the job and the signals the platform shows about them. */

export function ProposalClientSection({
  proposal: p,
  platform,
  patch
}: {
  proposal: Proposal
  platform: Platform
  patch: (p: ProposalPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  return (
    <section className="flex flex-col gap-4">
      <SectionLabel>Клієнт</SectionLabel>
      <FieldRow>
        <TextField
          label="Ім’я або компанія"
          maxLength={PROPOSAL_L.clientName}
          value={p.clientName}
          onSave={(clientName) => patch({ clientName })}
        />
        <Field label="Країна" htmlFor={`country-${p.id}`}>
          <CountryCombobox
            id={`country-${p.id}`}
            value={p.clientCountry}
            onChange={(clientCountry) => patch({ clientCountry })}
          />
        </Field>
        <NumberField
          label="Рейтинг"
          // An old 0 means «no rating yet»: shown empty, not as an error.
          value={p.clientRating || null}
          {...R.clientRating}
          onCommit={(clientRating) => patch({ clientRating })}
          placeholder="Напр.: 4,9"
          unit="★"
        />
        <NumberField
          label="Витрачено"
          value={p.clientSpent}
          {...R.clientSpent}
          onCommit={(clientSpent) => patch({ clientSpent })}
          placeholder="Напр.: 25 000"
          currency={platform.currency}
        />
        <NumberField
          label="Частка найму"
          value={p.clientHireRate}
          {...R.clientHireRate}
          onCommit={(clientHireRate) => patch({ clientHireRate })}
          placeholder="Напр.: 70"
          unit="%"
        />
        <BucketField
          id={`proposals-on-job-${p.id}`}
          label="Відгуків на вакансію"
          value={p.proposalsOnJob}
          buckets={PROPOSAL_COUNTS}
          labels={PROPOSAL_COUNT_LABEL}
          bucketOf={proposalCountOf}
          placeholder="Як на сторінці вакансії"
          onChange={(proposalsOnJob) => patch({ proposalsOnJob })}
        />
      </FieldRow>
      {/* While reading only the positive fact is shown: a locked «off» switch read as a warning. */}
      {readOnly ? (
        p.paymentVerified && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} className="flex w-fit cursor-help items-center gap-1.5 text-body">
                <BadgeCheck className="size-4 text-success" aria-hidden />
                Оплату верифіковано
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{VERIFIED_HINT}</TooltipContent>
          </Tooltip>
        )
      ) : (
        <div className="flex items-center gap-2.5">
          <Switch
            id={`verified-${p.id}`}
            checked={!!p.paymentVerified}
            onCheckedChange={(paymentVerified) => patch({ paymentVerified })}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Label
                htmlFor={`verified-${p.id}`}
                className="cursor-help text-body font-normal text-foreground"
              >
                Оплату верифіковано
                {p.paymentVerified && <BadgeCheck className="size-4 text-success" aria-hidden />}
              </Label>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{VERIFIED_HINT}</TooltipContent>
          </Tooltip>
        </div>
      )}
    </section>
  )
}
