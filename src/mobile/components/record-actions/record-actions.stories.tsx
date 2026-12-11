import type { Meta, StoryObj } from '@storybook/react-vite'
import { recordActions } from '../../model/record-actions'
import { SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { RecordActions } from './record-actions'

const meta = {
  title: 'Mobile/RecordActions',
  component: RecordActions,
  args: { actions: recordActions('checklists', 't1', SAMPLE_SNAPSHOT) }
} satisfies Meta<typeof RecordActions>

export default meta
type Story = StoryObj<typeof meta>

export const Template: Story = {}

export const Debt: Story = { args: { actions: recordActions('debts', 'd1', SAMPLE_SNAPSHOT) } }

/** Only «Редагувати»: a record nothing is added from. */
export const Idea: Story = { args: { actions: recordActions('ideas', 'i1', SAMPLE_SNAPSHOT) } }
