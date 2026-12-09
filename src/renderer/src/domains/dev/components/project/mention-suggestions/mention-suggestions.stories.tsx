import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SUGGESTIONS } from '../../../hub.fixtures'
import { MentionSuggestions } from './'

const meta = {
  title: 'Domains/Dev/Project/MentionSuggestions',
  component: MentionSuggestions,
  args: {
    name: 'vault-landing',
    items: SUGGESTIONS,
    linking: false,
    onLink: () => undefined,
    onLinkAll: () => undefined,
    onHide: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-136">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MentionSuggestions>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Linking: Story = { args: { linking: true } }
/** Nothing to offer: no section at all. */
export const Empty: Story = { args: { items: [] } }
