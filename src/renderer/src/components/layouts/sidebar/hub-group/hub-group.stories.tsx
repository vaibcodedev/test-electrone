import type { CSSProperties, ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HUBS } from '@/app/navigation'
import { SidebarGroup, SidebarMenu, SidebarProvider } from '@/components/ui/sidebar'
import { HubGroup } from './hub-group'

const SHELL_VARS = { '--sidebar-width': '244px', '--sidebar-width-icon': '56px' } as CSSProperties

const meta = {
  title: 'Layouts/Sidebar/HubGroup',
  component: HubGroup,
  args: { hub: HUBS[0], pathname: '/boards' },
  decorators: [
    (Story): ReactElement => (
      <SidebarProvider className="min-h-0 w-auto bg-sidebar p-2" style={SHELL_VARS}>
        <SidebarGroup className="w-(--sidebar-width)">
          <SidebarMenu>
            <Story />
          </SidebarMenu>
        </SidebarGroup>
      </SidebarProvider>
    )
  ]
} satisfies Meta<typeof HubGroup>

export default meta
type Story = StoryObj<typeof meta>

/** The hub of the current page, folded or open (the open state is remembered in the UI store). */
export const ActiveHub: Story = {}
export const OtherPage: Story = { args: { pathname: '/' } }
export const SecondHub: Story = { args: { hub: HUBS[1], pathname: '/' } }
