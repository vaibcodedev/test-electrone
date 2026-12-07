import { type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { type BillingType, type Currency, type Payment } from '@shared/domain/crm'
import { fmtMoney } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { Section } from '@/components/common/record/section'
import { useInlineForm } from '@/hooks/form/use-inline-form'
import { PaymentForm } from '../payment-form'
import { PaymentRow } from '../payment-row'

/** Payments; for fixed-price projects they are payment stages measured against the price. */
export function PaymentsSection({
  projectId,
  currency,
  payments,
  billing,
  price
}: {
  projectId: string
  currency: Currency
  payments: Payment[]
  billing: BillingType
  price: number
}): ReactElement {
  const mode = useDetailMode()
  const stages = billing === 'fixed'
  const [adding, setAdding] = useInlineForm(stages ? 'етап' : 'оплату')
  const planned = payments
    .filter((p) => p.status !== 'cancelled')
    .reduce((s, p) => s + (p.currency === currency ? p.amount : 0), 0)
  const remaining = stages && price > 0 ? Math.max(0, price - planned) : undefined
  const add = stages ? 'Додати етап' : 'Додати оплату'
  const hasNotes = payments.some((p) => p.note)
  return (
    <Section
      title={stages ? 'Етапи оплати' : 'Оплати'}
      hint={
        stages && price > 0
          ? planned < price
            ? `Не розподілено ${fmtMoney(price - planned, currency)}`
            : 'Усю вартість розподілено на етапи'
          : billing === 'retainer'
            ? 'Платежі за місяцями ретейнера'
            : undefined
      }
      action={
        !adding && (
          <Button variant="soft" size="sm" data-edit-only onClick={() => setAdding(true)}>
            <Plus /> {stages ? 'Етап' : 'Оплата'}
          </Button>
        )
      }
    >
      {stages && price > 0 && planned > price && (
        <p className="text-caption text-warn">
          Етапи на {fmtMoney(planned - price, currency)} більші за вартість проєкту — змініть
          вартість або етап.
        </p>
      )}
      {adding && (
        <PaymentForm
          projectId={projectId}
          currency={currency}
          stage={stages}
          remaining={remaining}
          onDone={() => setAdding(false)}
        />
      )}
      {payments.length > 0 && (
        <Card className="@container py-2">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Сума</TableHead>
                {hasNotes && (
                  <TableHead className="hidden @md:table-cell">
                    {stages ? 'Етап' : 'Коментар'}
                  </TableHead>
                )}
                <TableHead className="hidden @md:table-cell">Дата</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead className="hidden @md:table-cell" />
              </TableRow>
            </TableHeader>
            <TableBody className="[&_td:first-child]:pl-5">
              {payments.map((p) => (
                <PaymentRow
                  key={p.id}
                  payment={p}
                  stage={stages}
                  currency={currency}
                  remaining={remaining}
                  showNote={hasNotes}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {!payments.length && !adding && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body leading-relaxed text-muted-foreground">
            {stages
              ? 'Етапів ще немає. Розбийте вартість на етапи з термінами — прострочки з’являться на головній і в календарі.'
              : 'Оплат ще немає. Додайте очікувані платежі з терміном — прострочки з’являться на головній і в календарі.'}
          </p>
          {!mode.editing && (
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                mode.setEditing(true)
                setAdding(true)
              }}
            >
              <Plus /> {add}
            </Button>
          )}
        </div>
      )}
    </Section>
  )
}
