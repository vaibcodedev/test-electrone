import type { Meta, StoryObj } from '@storybook/react-vite'
import { pendingItems } from '../../model/pending'
import { sampleSection, SAMPLE_OUTBOX_VIEW, SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { filterSection, NO_FILTERS } from '../../model/filters'
import { withPhoneMarks } from '../../model/regular-marks'
import { sectionView } from '../../model/sections'
import { SAMPLE_MARK, SAMPLE_MONEY_SNAPSHOT } from '../../model/story-samples-money'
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
