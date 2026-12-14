import { type ReactElement } from 'react'
import { projectInputSchema } from '@shared/domain/crm'
import { rangesOf } from '@/lib/form/limits'
import { NumberField } from '@/components/common/form/number-field'
import { fmtPercent } from '@/lib/format/format'

const FEE_RANGE = rangesOf(projectInputSchema).feePercent

/** Fee % input for a contract (shown only when the contract is on a platform). */
export function FeeField({
  value,
  onChange,
  platformDefault,
  platformName,
  onInvalidChange
}: {
  value: number | null | undefined
  onChange: (feePercent: number | null) => void
  platformDefault?: number
  platformName?: string
  /** Dialog: the typed fee is out of range, block submit. */
  onInvalidChange?: (invalid: boolean) => void
}): ReactElement {
  const typical = platformDefault !== undefined && platformDefault > 0
  return (
    <NumberField
      label="Комісія платформи"
      value={value}
      {...FEE_RANGE}
      step={0.5}
      unit="%"
      hint={
        typical
          ? `Якщо лишити порожнім — типова комісія ${platformName ?? 'платформи'}: ${fmtPercent(platformDefault)}`
          : 'Якщо лишити порожнім — без комісії'
      }
      onCommit={onChange}
      onValidityChange={onInvalidChange}
    />
  )
}
