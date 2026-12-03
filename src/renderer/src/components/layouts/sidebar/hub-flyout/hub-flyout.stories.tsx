import type { CSSProperties, ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HUBS } from '@/app/navigation'
import { SidebarGroup, SidebarMenu, SidebarProvider } from '@/components/ui/sidebar'
import { HubFlyout } from './hub-flyout'

const SHELL_VARS = { '--sidebar-width': '244px', '--sidebar-width-icon': '56px' } as CSSProperties

const meta = {
  title: 'Layouts/Sidebar/HubFlyout',
  component: HubFlyout,
  args: { hub: HUBS[0], pathname: '/boards' },
  decorators: [
    (Story): ReactElement => (
      <SidebarProvider
        open={false}
        className="h-72 min-h-0 w-auto bg-sidebar p-2"
        style={SHELL_VARS}
      >
        <SidebarGroup className="w-(--sidebar-width-icon)">
          <SidebarMenu>
            <Story />
          </SidebarMenu>
        </SidebarGroup>
      </SidebarProvider>
    )
  ]
} satisfies Meta<typeof HubFlyout>

export default meta
type Story = StoryObj<typeof meta>

/** Folded sidebar: the hub is an icon; click it (or Enter, ↓) to open its sections to the right. */
export const ActiveHub: Story = {}
export const OtherPage: Story = { args: { pathname: '/' } }
