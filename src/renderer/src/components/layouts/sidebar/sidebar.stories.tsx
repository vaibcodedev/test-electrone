import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from './sidebar'

const SHELL_VARS = { '--sidebar-width': '244px', '--sidebar-width-icon': '56px' } as CSSProperties

function Seed({
  entries,
  children
}: {
  entries: [unknown[], unknown][]
  children: ReactNode
}): ReactElement {
  const client = useQueryClient()
  useState(() => entries.forEach(([key, data]) => client.setQueryData(key, data)))
  return <>{children}</>
}
function Frame({ open, children }: { open: boolean; children: ReactNode }): ReactElement {
  return (
    <SidebarProvider open={open} className="h-160 min-h-0 w-auto bg-frame p-2.5" style={SHELL_VARS}>
      {children}
    </SidebarProvider>
  )
}

const TODAY = {
  cards: [{ columnIsDone: true }, { columnIsDone: false }, { columnIsDone: false }],
  overdue: []
}
const COUNTS = { idea: 24, board: 5, checklist: 12, snippet: 48 }

const meta = {
  title: 'Layouts/Sidebar/AppSidebar',
  component: AppSidebar,
  args: { pathname: '/ideas' },
  decorators: [
    (Story): ReactElement => (
      <Seed entries={[[['app', 'dashboard', null], { counts: COUNTS, today: TODAY }]]}>
        <Story />
      </Seed>
    )
  ]
} satisfies Meta<typeof AppSidebar>

export default meta
type Story = StoryObj<typeof meta>

export const Expanded: Story = {
  render: (): ReactElement => (
    <Frame open>
      <AppSidebar pathname="/ideas" />
    </Frame>
  )
}
/** Folded to a strip of icons; hubs open as flyout menus. */
export const Folded: Story = {
  render: (): ReactElement => (
    <Frame open={false}>
      <AppSidebar pathname="/ideas" />
    </Frame>
  )
}
