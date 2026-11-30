import type { DebtDirection, DebtEntryKind, DebtKind, RatePeriod } from '@shared/domain/debts'

export const DIRECTION_LABEL: Record<DebtDirection, string> = {
  owe: 'Я винен',
  owed: 'Мені винні'
}

export const KIND_LABEL: Record<DebtKind, string> = {
  plain: 'Без відсотків',
  card: 'Кредитка',
  installment: 'Розстрочка',
  other: 'Позика під відсоток'
}

/** One line under each kind in the form: what it is for. */
export const KIND_HINT: Record<DebtKind, string> = {
  plain: 'Позичили в друга чи родичів — можна вказати, до якого дня повернути',
  card: 'Кредитний ліміт: ставка, мінімальний платіж, пільговий період',
  installment: 'Оплата частинами: щомісячний платіж, скільки лишилось, комісія',
  other: 'Кредит чи позика зі ставкою на місяць або на рік'
}

export const RATE_PERIOD_LABEL: Record<RatePeriod, string> = {
  month: 'на місяць',
  year: 'на рік'
}

/** The button / dialog title of each kind of history entry. «Мені винні» words it from the other side. */
export function entryTitle(kind: DebtEntryKind, direction: DebtDirection): string {
  if (direction === 'owed')
    return {
      repay: 'Повернули',
      borrow: 'Позичив ще',
      interest: 'Нараховано відсотки',
      fee: 'Нараховано комісію',
      reconcile: 'Звірити залишок'
    }[kind]
  return {
    repay: 'Внести платіж',
    borrow: 'Ще позичив',
    interest: 'Нараховано відсотки',
    fee: 'Нараховано комісію',
    reconcile: 'Звірити залишок'
  }[kind]
}

/** The label of an entry in the history list. */
export function entryLabel(kind: DebtEntryKind, direction: DebtDirection): string {
  if (direction === 'owed')
    return {
      repay: 'Повернули',
      borrow: 'Позичив ще',
      interest: 'Відсотки',
      fee: 'Комісія',
      reconcile: 'Звірка'
    }[kind]
  return {
    repay: 'Платіж',
    borrow: 'Позичено',
    interest: 'Відсотки',
    fee: 'Комісія',
    reconcile: 'Звірка'
  }[kind]
}
