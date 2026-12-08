import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HubTabs } from './hub-tabs'

// The global decorator's MemoryRouter starts at «/», so no tab is the current page here.
const meta = {
  title: 'Layouts/HubTabs',
  component: HubTabs,
  args: { hub: 'finance' }
} satisfies Meta<typeof HubTabs>

export default meta
type Story = StoryObj<typeof meta>

/** Фінанси: «Огляд» and the menu items, in menu order. */
export const Finance: Story = {}

/** Narrower than the tabs (960 with the AI chat): one row that scrolls sideways and fades at the edge. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
}
