import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuickAddForm } from './quick-add-form'

const meta = {
  title: 'Domains/QuickAdd/QuickAddForm',
  component: QuickAddForm,
  args: { onDone: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuickAddForm>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Snippet: Story = { args: { initialTarget: 'snippet' } }
export const WithText: Story = {
  args: { initialTarget: 'idea', initialText: 'Темна тема для розширення' }
}
export const Word: Story = { args: { initialTarget: 'word', initialText: 'ubiquitous' } }
