import {
  type DebtDirection,
  type DebtKind,
  type RatePeriod,
  DEBT_KIND_LABEL,
  type DebtEntryKind
} from '@shared/domain/debts'

export const DIRECTION_LABEL: Record<DebtDirection, string> = {
  owe: 'Я винен',
  owed: 'Мені винні'
}

export const KIND_LABEL: Record<DebtKind, string> = DEBT_KIND_LABEL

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

export const MIN_PAYMENT_LABEL: Record<DebtKind, string> = {
  plain: 'Платити на місяць',
  card: 'Мін. платіж',
  installment: 'Щомісячний платіж',
  other: 'Мін. платіж на місяць'
}

/** The amount field's label in the history-entry form. */
export function entryAmountLabel(kind: DebtEntryKind, owe: boolean): string {
  const label: Record<DebtEntryKind, string> = {
    repay: owe ? 'Сума платежу' : 'Скільки повернули',
    borrow: owe ? 'Скільки позичив' : 'Скільки позичив ще',
    interest: 'Нараховано',
    fee: 'Комісія',
    reconcile: owe ? 'Залишок у банку зараз' : 'Залишок за домовленістю'
  }
  return label[kind]
}

/** What the history-entry form says about the entry's money (no income, no expense…). */
export function entryDescription(kind: DebtEntryKind, owe: boolean): string | undefined {
  return kind === 'reconcile'
    ? owe
      ? 'Впишіть залишок, який показує банк. Якщо він вищий, укажіть, скільки з різниці — відсотки й комісії: лише вони стануть витратою. Решта — покупки чи інше зростання боргу.'
      : 'Впишіть залишок за домовленістю. Різниця — не дохід і не витрата.'
    : kind === 'repay'
      ? owe
        ? 'Погашення боргу — не витрата. Витратою стане лише частина з відсотками й комісією.'
        : 'Повернені вам гроші — не дохід: це ваші гроші.'
      : kind === 'borrow'
        ? owe
          ? 'Позичене — не дохід. Покупку кредиткою запишіть і у «Витрати», якщо хочете бачити, на що пішли гроші.'
          : 'Позичене комусь — не витрата: це ваші гроші, які мають повернутися.'
        : owe
          ? 'Відсотки й комісії рахуються як витрата місяця — один раз.'
          : undefined
}
