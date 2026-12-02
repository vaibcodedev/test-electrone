import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { draftOf, emptyDraft } from '../../model/time-range'
import { EntryForm } from './entry-form'
import { ENTRIES } from '../crm-work.fixtures'

const meta = {
  title: 'Domains/Crm/Time/EntryForm',
  component: EntryForm,
  args: {
    initial: emptyDraft(),
    submitLabel: 'Додати',
    showBillable: true,
    pending: false,
    onSubmit: () => undefined,
    onCancel: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EntryForm>

export default meta
type Story = StoryObj<typeof meta>

export const New: Story = {}
export const Edit: Story = {
  args: { initial: draftOf(ENTRIES[0]), edit: true, submitLabel: 'Зберегти' }
}
export const Pending: Story = { args: { pending: true } }
export const WithoutBillable: Story = { args: { showBillable: false } }
