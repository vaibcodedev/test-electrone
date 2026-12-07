import { useId, type ReactElement } from 'react'
import {
  projectInputSchema,
  type BillingType,
  type ProjectPatch,
  type ProjectSummary,
  BILLING_LABEL
} from '@shared/domain/crm'
import { rangesOf, DUE_BEFORE_START } from '@/lib/form/limits'
import { fmtDay, fmtHours, fmtPercent } from '@/lib/format/format'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { SectionLabel } from '@/components/common/data/section-label'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { InfoList, InfoRow } from '@/components/common/data/info-list'
import { DatePicker } from '@/components/common/form/date-picker'
import { BILLING_AMOUNT_LABEL } from '../../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { BillingPicker } from '../../billing-picker'
import { amountPatch } from '../../../model/money'
import { FeeField } from '../../platform/fee-field'
import { PlatformSelect } from '../../platform/platform-select'
import { usePlatforms } from '../../../hooks/use-platforms'
import { PROJECT_AMOUNT_ID } from '../../../model/constants'

const PROJECT_R = rangesOf(projectInputSchema)

/** Project terms as text (view mode of the aside); price and platform are in the header. */
function ProjectTermsView({ project: p }: { project: ProjectSummary }): ReactElement {
  return (
    <InfoList>
      {p.platformId && p.billing !== 'none' && (
        <InfoRow label="Комісія">{fmtPercent(p.effectiveFeePercent)}</InfoRow>
      )}
      <InfoRow label="Оплата">{BILLING_LABEL[p.billing]}</InfoRow>
      {p.billing === 'hourly' && p.budgetHours > 0 && (
        <InfoRow label="Бюджет">{fmtHours(p.budgetHours * 60)}</InfoRow>
      )}
      {p.startAt && (
        <InfoRow label={p.billing === 'retainer' ? 'Ретейнер з' : 'Початок'}>
          {fmtDay(p.startAt)}
        </InfoRow>
      )}
      {p.dueAt && (
        <InfoRow label={p.billing === 'retainer' ? 'Ретейнер до' : 'Дедлайн'}>
          {fmtDay(p.dueAt)}
        </InfoRow>
      )}
    </InfoList>
  )
}

export function Terms({
  project,
  patch
}: {
  project: ProjectSummary
  patch: (p: ProjectPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  if (readOnly)
    return (
      <section className="flex flex-col gap-3">
        <SectionLabel>Умови</SectionLabel>
        <ProjectTermsView project={project} />
      </section>
    )
  return <TermsEditor project={project} patch={patch} />
}

function TermsEditor({
  project,
  patch
}: {
  project: ProjectSummary
  patch: (p: ProjectPatch) => void
}): ReactElement {
  const uid = useId()
  const amountLabel = BILLING_AMOUNT_LABEL[project.billing]
  const amount = project.billing === 'hourly' ? project.rate : project.fixedPrice
  const platforms = usePlatforms()
  const platform = platforms.find((x) => x.id === project.platformId)
  const dueBeforeStart = !!project.startAt && !!project.dueAt && project.dueAt < project.startAt
  return (
    <section className="flex flex-col gap-3">
      <SectionLabel>Платформа</SectionLabel>
      <PlatformSelect
        aria-label="Платформа"
        value={project.platformId}
        onChange={(platformId) => patch({ platformId })}
      />
      {project.platformId && project.billing !== 'none' && (
        <FeeField
          key={`fee-${project.platformId}`}
          value={project.feePercent}
          platformDefault={platform?.defaultFeePercent}
          platformName={platform?.name}
          onChange={(feePercent) => patch({ feePercent })}
        />
      )}
      <SectionLabel>Умови оплати</SectionLabel>
      <BillingPicker
        value={project.billing}
        onChange={(billing: BillingType) => patch({ billing, ...amountPatch(billing, amount) })}
      />
      {/* items-end: in a narrow pane «Ретейнер на місяць» takes two lines and «Валюта» one — the inputs stay level. */}
      <div className="grid grid-cols-2 items-end gap-2">
        {amountLabel && (
          <NumberField
            key={`amount-${project.billing}`}
            id={PROJECT_AMOUNT_ID}
            label={amountLabel}
            value={amount || null}
            min={0}
            max={(project.billing === 'hourly' ? PROJECT_R.rate : PROJECT_R.fixedPrice)?.max}
            unit={CURRENCY_SIGN[project.currency]}
            onCommit={(v) =>
              patch(project.billing === 'hourly' ? { rate: v ?? 0 } : { fixedPrice: v ?? 0 })
            }
          />
        )}
        {project.billing !== 'none' && (
          <Field label="Валюта" htmlFor={`${uid}-currency`}>
            <CurrencySelect
              id={`${uid}-currency`}
              value={project.currency}
              onChange={(currency) => patch({ currency })}
            />
          </Field>
        )}
        {project.billing === 'hourly' && (
          <NumberField
            id={`${uid}-budget`}
            label="Бюджет"
            unit="год"
            value={project.budgetHours || null}
            {...PROJECT_R.budgetHours}
            step={0.5}
            placeholder="без ліміту"
            onCommit={(v) => patch({ budgetHours: v ?? 0 })}
          />
        )}
      </div>
      <Field label={project.billing === 'retainer' ? 'Ретейнер з' : 'Початок'}>
        <DatePicker
          value={project.startAt}
          onChange={(startAt) => patch({ startAt })}
          placeholder="Не вказано"
        />
      </Field>
      <Field
        label={project.billing === 'retainer' ? 'Ретейнер до' : 'Дедлайн'}
        error={dueBeforeStart ? DUE_BEFORE_START : undefined}
      >
        <DatePicker
          value={project.dueAt}
          min={project.startAt}
          invalid={dueBeforeStart}
          onChange={(dueAt) => patch({ dueAt })}
          placeholder="Без терміну"
        />
      </Field>
    </section>
  )
}
