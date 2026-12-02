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
