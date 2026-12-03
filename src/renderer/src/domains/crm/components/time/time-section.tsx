import type { ReactElement } from 'react'
import { TimeSection as RecordTimeSection } from '@/components/common/record/time-section'

/**
 * Time of a CRM project: the shared time section with the project's money. For hourly projects it drives the
 * money; for others it is a secondary «how long it really took» log.
 */
export function TimeSection({
  projectId,
  rate,
  currency,
  hourly,
  secondary,
  unpaid
}: {
  projectId: string
  rate: number
  currency: string
  hourly: boolean
  secondary?: boolean
  /** «Без оплати»: there is no rate to talk about, only where the time goes. */
  unpaid?: boolean
}): ReactElement {
  return (
    <RecordTimeSection
      target={{ type: 'project', id: projectId }}
      showBillable={hourly}
      money={hourly ? { rate, currency } : undefined}
      hint={
        unpaid
          ? 'Для себе: скільки насправді йде на проєкт.'
          : secondary
            ? 'Для себе: скільки насправді йде на проєкт. На оплату не впливає.'
            : 'Години потрапляють у розрахунок оплати.'
      }
      emptyText={
        hourly
          ? 'Годин ще немає. Запустіть таймер або додайте час вручну.'
          : unpaid
            ? 'Запустіть таймер або додайте час вручну — побачите, скільки йде на проєкт.'
            : 'Запустіть таймер, щоб бачити фактичну ставку проєкту.'
      }
    />
  )
}
