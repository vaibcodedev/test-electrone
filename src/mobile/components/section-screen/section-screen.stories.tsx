import type { Meta, StoryObj } from '@storybook/react-vite'
import { pendingItems } from '../../model/pending'
import { withPendingMoney } from '../../model/pending-money'
import { sampleSection, SAMPLE_OUTBOX_VIEW, SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { filterSection, NO_FILTERS } from '../../model/filters'
import { withPhoneMarks } from '../../model/regular-marks'
import { sectionView } from '../../model/sections'
import {
  SAMPLE_CONTRIBUTION,
  SAMPLE_EXPENSE,
  SAMPLE_MARK,
  SAMPLE_MONEY_SNAPSHOT,
  SAMPLE_PLANS,
  SAMPLE_REPAYMENT
} from '../../model/story-samples-money'
import {
  SAMPLE_GROCERIES,
  SAMPLE_INTEREST,
  SAMPLE_MORE_SNAPSHOT,
  SAMPLE_WITHDRAWAL
} from '../../model/story-samples-more'
import type { SectionView } from '../../model/types'
import { SectionScreen } from './section-screen'

const meta = {
  title: 'Mobile/SectionScreen',
  component: SectionScreen,
  args: { section: sampleSection('debts') }
} satisfies Meta<typeof SectionScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Debts: Story = {}

export const Empty: Story = {
  args: { section: { id: 'notes', label: 'Нотатки', count: 0, groups: [] } }
}

export const AddedOnPhone: Story = {
  args: {
    section: sampleSection('ideas'),
    canAdd: true,
    pending: pendingItems('ideas', SAMPLE_SNAPSHOT, SAMPLE_OUTBOX_VIEW),
    outbox: { problem: 'offline', notice: null }
  }
}

export const RunStartedOnPhone: Story = {
  args: {
    section: sampleSection('checklists'),
    canAdd: true,
    pending: pendingItems('checklists', SAMPLE_SNAPSHOT, SAMPLE_OUTBOX_VIEW)
  }
}

const markView = { entries: [SAMPLE_MARK], recent: [] }
const marked = withPhoneMarks(SAMPLE_MONEY_SNAPSHOT, markView)
const monthOf = (id: 'income' | 'expenses'): SectionView =>
  filterSection(id, sectionView(id, marked.sections)!, marked.sections, NO_FILTERS)!.view

/** Доходи of a month: regular incomes with their paydays received, a mark made here waiting for Vault. */
export const IncomeMonth: Story = {
  args: {
    section: monthOf('income'),
    canAdd: true,
    pending: pendingItems('income', marked, markView)
  }
}

/** Витрати of a month: the regular payments, paid or not. */
export const ExpensesMonth: Story = { args: { section: monthOf('expenses'), canAdd: true } }

const spent = { entries: [SAMPLE_EXPENSE], recent: [] }
const withSpent = withPendingMoney(SAMPLE_MONEY_SNAPSHOT, spent)

/** An expense added here, waiting for Vault: already in «Витрати» and «Прибуток», with a note under them. */
export const ExpenseFromPhone: Story = {
  args: {
    section: filterSection(
      'expenses',
      sectionView('expenses', withSpent.sections)!,
      withSpent.sections,
      NO_FILTERS
    )!.view,
    canAdd: true,
    pending: pendingItems('expenses', withSpent, spent)
  }
}

const repaid = { entries: [SAMPLE_REPAYMENT], recent: [] }
const withRepaid = withPendingMoney(SAMPLE_SNAPSHOT, repaid)

/** A repayment made here: the card's balance and «Я винен» are already lower. */
export const RepaymentFromPhone: Story = {
  args: {
    section: sectionView('debts', withRepaid.sections)!,
    canAdd: true,
    pending: pendingItems('debts', withRepaid, repaid)
  }
}

const saved = { entries: [SAMPLE_CONTRIBUTION], recent: [] }
const plans = { ...SAMPLE_SNAPSHOT, sections: { ...SAMPLE_SNAPSHOT.sections, plans: SAMPLE_PLANS } }
const withSaved = withPendingMoney(plans, saved)

/** Money put aside here: in the plan's «Відкладено», the forecast waits for Vault. */
export const ContributionFromPhone: Story = {
  args: {
    section: sectionView('plans', withSaved.sections)!,
    canAdd: true,
    pending: pendingItems('plans', withSaved, saved)
  }
}

const more = {
  entries: [SAMPLE_WITHDRAWAL, SAMPLE_GROCERIES, SAMPLE_INTEREST],
  recent: []
}
const withMore = withPendingMoney(SAMPLE_MORE_SNAPSHOT, more)
const monthMore = (id: 'income' | 'expenses'): SectionView =>
  filterSection(id, sectionView(id, withMore.sections)!, withMore.sections, NO_FILTERS)!.view

/** Доходи of a month with «Виплати з платформ» and «Гроші на платформах»; a withdrawal made here waits. */
export const IncomeWithdrawals: Story = {
  args: {
    section: monthMore('income'),
    canAdd: true,
    pending: pendingItems('income', withMore, more)
  }
}

/** Витрати of a month: «На життя» with groceries bought here counted, and the payments of other months. */
export const ExpensesLiving: Story = {
  args: {
    section: monthMore('expenses'),
    canAdd: true,
    pending: pendingItems('expenses', withMore, more)
  }
}
