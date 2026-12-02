import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SidebarProvider } from '@/components/ui/sidebar'
import { SidebarToggle } from './sidebar-toggle'

const meta = {
  title: 'Layouts/SidebarToggle',
  component: SidebarToggle,
  decorators: [
    (Story): ReactElement => (
      <SidebarProvider className="min-h-0 w-auto">
        <Story />
      </SidebarProvider>
    )
  ]
} satisfies Meta<typeof SidebarToggle>

export default meta
type Story = StoryObj<typeof meta>

/** Hover for the tooltip with the keys (Ctrl B). */
export const Default: Story = {}
