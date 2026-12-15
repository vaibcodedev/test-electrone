import { type ReactElement } from 'react'
import { WORK_FORMATS, type ApplicationDetails, type ApplicationPatch } from '@shared/domain/jobs'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { Segmented } from '@/components/common/form/segmented'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { TextField } from '@/components/common/form/text-field'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { FORMAT_LABEL, salaryLabel } from '../../../model/labels'
import { SalaryFields } from '../salary-fields'
import { APPLICATION_L } from '../../../model/limits'

/** «Умови»: one readable salary line in view mode, the fields while editing. */
export function ConditionsSection({
  application: a,
  patch
}: {
  application: ApplicationDetails
  patch: (p: ApplicationPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const salary = salaryLabel(a.salaryMin, a.salaryMax, a.currency)
  return (
    <section className="flex flex-col gap-4">
      <SectionLabel>Умови</SectionLabel>
      {readOnly ? (
        <Field label="Зарплата">
          {salary ? <span className="text-body tabular-nums">{salary}</span> : <span data-empty />}
        </Field>
      ) : (
        <FieldRow columns="money-pair">
          <SalaryFields min={a.salaryMin} max={a.salaryMax} currency={a.currency} patch={patch} />
          <Field label="Валюта">
            <CurrencySelect value={a.currency} onChange={(currency) => patch({ currency })} />
          </Field>
        </FieldRow>
      )}
      <FieldRow>
        <Field label="Формат">
          <Segmented
            size="default"
            value={a.format}
            onChange={(format) => patch({ format })}
            options={WORK_FORMATS.map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
          />
        </Field>
        <TextField
          label="Місто / часовий пояс"
          value={a.location}
          onSave={(location) => patch({ location })}
          placeholder="Київ, EU timezone…"
          maxLength={APPLICATION_L.location}
        />
      </FieldRow>
    </section>
  )
}
