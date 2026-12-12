import type { Meta, StoryObj } from '@storybook/react-vite'
import { SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { SAMPLE_MONEY_SNAPSHOT } from '../../model/story-samples-money'
import { AddScreen } from './add-screen'

const meta = {
  title: 'Mobile/AddScreen',
  component: AddScreen,
  args: {
    section: 'ideas',
    op: 'idea.create',
    snapshot: SAMPLE_SNAPSHOT,
    onSubmit: async (): Promise<void> => undefined
  }
} satisfies Meta<typeof AddScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}

export const ClientOrProject: Story = { args: { section: 'clients', op: 'client.create' } }

export const OlderVault: Story = {
  args: { snapshot: { ...SAMPLE_SNAPSHOT, inbox: undefined } }
}

/** «Редагувати» a debt: who owes whom and the currency stay as on the computer. */
export const EditDebt: Story = { args: { section: 'debts', op: 'debt.update', target: 'd1' } }

/** A change of this record already with Vault: the next one waits. */
export const EditWaits: Story = {
  args: {
    op: 'idea.update',
    target: 'i1',
    outbox: {
      entries: [],
      recent: [
        {
          entry: {
            id: 'o7',
            op: { type: 'idea.update', id: 'i1', baseUpdatedAt: 0, title: 'x' },
            createdAt: 0,
            state: 'sent',
            message: null
          },
          message: null,
          ref: { type: 'idea', id: 'i1' }
        }
      ]
    }
  }
}

/** Доходи: one-off or regular, switched on top; the regular one asks how often. */
export const RegularIncome: Story = {
  args: { section: 'income', op: 'regular-income.create', snapshot: SAMPLE_MONEY_SNAPSHOT }
}
