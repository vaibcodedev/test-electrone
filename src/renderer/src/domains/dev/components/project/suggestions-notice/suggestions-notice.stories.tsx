import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SuggestionsNotice } from './'

const meta = {
  title: 'Domains/Dev/Project/SuggestionsNotice',
  component: SuggestionsNotice,
  args: {
    name: 'vault-landing',
    count: 3,
    linking: false,
    onReview: () => undefined,
    onLinkAll: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-136">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SuggestionsNotice>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const One: Story = { args: { count: 1 } }
export const Linking: Story = { args: { linking: true } }
export const LongName: Story = {
  args: { name: 'old-prototype-with-a-very-long-project-name-for-overflow-checks', count: 24 }
}
