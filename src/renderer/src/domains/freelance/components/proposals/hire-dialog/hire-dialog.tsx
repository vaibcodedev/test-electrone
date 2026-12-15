import { type ReactElement, useState } from 'react'
import { useNavigate } from 'react-router'
import { projectInputSchema } from '@shared/domain/crm'
import type { Platform, Proposal } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { limitsOf, rangesOf, requiredOf } from '@/lib/form/limits'
import { fmtMoney } from '@/lib/format/format'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { Segmented } from '@/components/common/form/segmented'
import { FormDialog } from '@/components/common/form/form-dialog'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'

const TITLE_MAX = limitsOf(projectInputSchema).title
const PROJECT_R = rangesOf(projectInputSchema)
const PROJECT_REQ = requiredOf(projectInputSchema)

/**
 * «Контракт»: turns a won proposal into a CRM client + contract (project) on this platform.
 * Fee % comes from the proposal (shown by Upwork at bidding) or the platform default.
 */
export function HireDialog({
  open,
  onOpenChange,
  proposal,
  platform
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  proposal: Proposal
  platform: Platform
}): ReactElement {
  const navigate = useNavigate()
  const numbers = useInvalidFields()
  const [title, setTitle] = useState(proposal.jobTitle)
  const [billing, setBilling] = useState<'fixed' | 'hourly'>(proposal.bidType)
  const [amount, setAmount] = useState<number | null>(proposal.bidAmount || null)
  const [fee, setFee] = useState<number | null>(proposal.feePercent ?? platform.defaultFeePercent)
  const hire = useApiMutation('proposals', 'hire', {
    successMessage: 'Контракт створено',
    onSuccess: ({ projectId }) => {
      onOpenChange(false)
      navigate(`/projects/${projectId}`)
    }
  })
  // An hourly rate has a lower ceiling than a project price: switching to «Погодинно» re-checks it.
  const amountR = billing === 'hourly' ? PROJECT_R.rate : PROJECT_R.fixedPrice
  const amountNum = amount ?? 0
  const feeNum = fee ?? 0

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Оформити контракт"
      description={
        <>
          Клієнт і проєкт з’являться в «Клієнтах і проєктах»
          {proposal.clientName ? ` — ${proposal.clientName}` : ''}. Відгук перейде в статус
          «Контракт».
        </>
      }
      submitLabel="Створити контракт"
      className="sm:max-w-115"
      invalid={numbers.invalid}
      pending={hire.isPending}
      onSubmit={() =>
        hire.mutate({
          proposalId: proposal.id,
          clientId: proposal.clientId,
          title: title.trim(),
          billing,
          amount: amountNum,
          feePercent: feeNum
        })
      }
    >
      <Field label="Назва контракту" htmlFor="hire-title" required={PROJECT_REQ.title}>
        <Input
          id="hire-title"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
      </Field>
      <Field label="Оплата">
        <Segmented
          className="w-fit"
          value={billing}
          onChange={setBilling}
          options={[
            { value: 'fixed', label: 'Фіксована ціна' },
            { value: 'hourly', label: 'Погодинно' }
          ]}
        />
      </Field>
      <FieldRow>
        <NumberField
          label={billing === 'hourly' ? 'Ставка за годину' : 'Вартість проєкту'}
          value={amount}
          min={0}
          max={amountR?.max}
          currency={platform.currency}
          onCommit={setAmount}
          onValidityChange={numbers.report('amount')}
        />
        <NumberField
          label="Комісія платформи"
          value={fee}
          {...PROJECT_R.feePercent}
          step={0.5}
          unit="%"
          onCommit={setFee}
          onValidityChange={numbers.report('fee')}
        />
      </FieldRow>
      {amountNum > 0 && (
        <p className="text-caption text-muted-foreground">
          На руки {billing === 'hourly' ? 'за годину' : 'за проєкт'}:{' '}
          <span className="font-medium text-foreground tabular-nums">
            {fmtMoney(amountNum * (1 - feeNum / 100), platform.currency)}
          </span>
        </p>
      )}
    </FormDialog>
  )
}
