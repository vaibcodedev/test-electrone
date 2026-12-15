import type { ReactElement } from 'react'
import {
  BID_TYPES,
  proposalInputSchema,
  type Platform,
  type Proposal,
  type ProposalPatch
} from '@shared/domain/freelance'
import { rangesOf } from '@/lib/form/limits'
import { fmtPercent } from '@/lib/format/format'
import { NumberField } from '@/components/common/form/number-field'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { Segmented } from '@/components/common/form/segmented'
import { SectionLabel } from '@/components/common/data/section-label'
import { BID_TYPE_LABEL } from '../../../model/proposal-labels'

const R = rangesOf(proposalInputSchema)

/**
 * «Ставка»: bid type, amount, fee and paid credits. Unfilled amounts are stored as 0 but shown as
 * empty fields, so view mode hides them instead of reading «0 USD».
 */
export function ProposalBidSection({
  proposal: p,
  platform,
  patch
}: {
  proposal: Proposal
  platform: Platform
  patch: (p: ProposalPatch) => void
}): ReactElement {
  return (
    <section className="flex flex-col gap-4">
      <SectionLabel>Ставка</SectionLabel>
      <FieldRow>
        <Field label="Тип ставки">
          <Segmented
            className="w-fit"
            size="default"
            value={p.bidType}
            onChange={(bidType) => patch({ bidType })}
            options={BID_TYPES.map((t) => ({ value: t, label: BID_TYPE_LABEL[t] }))}
          />
        </Field>
        <NumberField
          label={p.bidType === 'hourly' ? 'Ставка за годину' : 'Сума'}
          value={p.bidAmount || null}
          {...R.bidAmount}
          onCommit={(v) => patch({ bidAmount: v ?? 0 })}
          currency={platform.currency}
        />
      </FieldRow>
      <FieldRow>
        <NumberField
          label="Комісія платформи"
          value={p.feePercent}
          {...R.feePercent}
          step={0.5}
          onCommit={(feePercent) => patch({ feePercent })}
          hint={`${platform.kind === 'upwork' ? 'Точну комісію Upwork видно під час відгуку. ' : ''}Якщо не заповнити — ${fmtPercent(platform.defaultFeePercent)} з налаштувань платформи.`}
          unit="%"
        />
      </FieldRow>
      {platform.creditsName && (
        <FieldRow>
          <NumberField
            label={platform.creditsName}
            integer
            value={p.credits || null}
            {...R.credits}
            onCommit={(v) => patch({ credits: v ?? 0 })}
          />
          <NumberField
            label="Буст"
            hint={`Скільки «${platform.creditsName}» додатково витрачено, щоб підняти відгук у списку.`}
            integer
            value={p.boostCredits || null}
            {...R.boostCredits}
            onCommit={(v) => patch({ boostCredits: v ?? 0 })}
          />
        </FieldRow>
      )}
    </section>
  )
}
