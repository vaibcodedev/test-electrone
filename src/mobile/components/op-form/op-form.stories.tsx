import type { Meta, StoryObj } from '@storybook/react-vite'
import { FORMS } from '../../model/forms'
import { SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { SAMPLE_MONEY_SNAPSHOT } from '../../model/story-samples-money'
import { OpForm } from './op-form'

const ctx = { snapshot: SAMPLE_SNAPSHOT, now: Date.now() }

const meta = {
  title: 'Mobile/OpForm',
  component: OpForm,
  args: { spec: FORMS['idea.create'], ctx, onSubmit: async (): Promise<void> => undefined }
} satisfies Meta<typeof OpForm>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}

export const Expense: Story = { args: { spec: FORMS['expense.create'] } }

export const Debt: Story = { args: { spec: FORMS['debt.create'] } }

export const Repay: Story = { args: { spec: FORMS['debt.repay'], ctx: { ...ctx, target: 'd1' } } }

export const StartRun: Story = {
  args: { spec: FORMS['checklist.start'], ctx: { ...ctx, target: 't1' } }
}

/** «Редагувати»: the adding form opened with the record's values; nothing changed — nothing to save. */
export const EditIdea: Story = {
  args: { spec: FORMS['idea.update'], ctx: { ...ctx, target: 'i1' } }
}

export const EditDebt: Story = {
  args: { spec: FORMS['debt.update'], ctx: { ...ctx, target: 'd1' } }
}

/** A checklist template: its name and each item's text. */
export const EditChecklist: Story = {
  args: { spec: FORMS['checklist.update'], ctx: { ...ctx, target: 't1' } }
}

const regular = FORMS['regular-income.create']
const moneyCtx = { snapshot: SAMPLE_MONEY_SNAPSHOT, now: new Date(2026, 11, 10, 18).getTime() }

/** A regular income: «Щомісяця» asks the day of month. */
export const RegularMonthly: Story = { args: { spec: regular, ctx: moneyCtx } }

/** «Щотижня»: the weekday and every how many weeks. */
export const RegularWeekly: Story = {
  args: {
    spec: { ...regular, initial: (c) => ({ ...regular.initial(c), period: 'week' }) },
    ctx: moneyCtx
  }
}

/** «Щодня»: weekdays only, or every day. */
export const RegularDaily: Story = {
  args: {
    spec: { ...regular, initial: (c) => ({ ...regular.initial(c), period: 'day' }) },
    ctx: moneyCtx
  }
}

/** «Отримано» from a regular income of the month: which payday, and how much came. */
export const Received: Story = {
  args: {
    spec: FORMS['regular-income.receive'],
    ctx: { ...moneyCtx, target: 'ri-ri2@2026-12' }
  }
}

/** «Оплачено» for a regular payment of the month. */
export const Paid: Story = {
  args: { spec: FORMS['subscription.pay'], ctx: { ...moneyCtx, target: 'r-s2@2026-12' } }
}
