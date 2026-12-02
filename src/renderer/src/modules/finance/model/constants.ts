export const CARD_TITLE = 'font-display text-heading text-foreground'

export const FINANCE_LINKS = [
  { to: '/finance', label: 'Огляд' },
  { to: '/finance/income', label: 'Доходи' },
  { to: '/finance/expenses', label: 'Витрати' },
  { to: '/finance/withdrawals', label: 'Виплати з платформ' },
  { to: '/finance/debts', label: 'Борги' },
  { to: '/finance/plans', label: 'Фінплани' }
]

/** Removal is permanent (unlike «У кошик»), and the confirm says so. */
export const REMOVE_SUB_TEXT =
  'Платіж буде видалено без можливості відновлення. Минулі витрати за ним залишаться в історії.'
