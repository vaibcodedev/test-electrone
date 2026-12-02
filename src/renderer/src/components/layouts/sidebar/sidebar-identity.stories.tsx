import type { CSSProperties, ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SidebarProvider } from '@/components/ui/sidebar'
import { SidebarIdentity } from './sidebar-identity'

const SHELL_VARS = { '--sidebar-width': '244px', '--sidebar-width-icon': '56px' } as CSSProperties

const meta = {
  title: 'Layouts/Sidebar/SidebarIdentity',
  component: SidebarIdentity
} satisfies Meta<typeof SidebarIdentity>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ open }: { open: boolean }): ReactElement {
  return (
    <SidebarProvider open={open} className="min-h-0 w-auto bg-frame p-2.5" style={SHELL_VARS}>
      <div className={open ? 'w-(--sidebar-width)' : 'w-(--sidebar-width-icon)'}>
        <SidebarIdentity />
      </div>
    </SidebarProvider>
  )
}

/** The lime card with today’s progress; the mock API has no tasks, so the bar is an empty stub. */
export const Card: Story = { render: (): ReactElement => <Demo open /> }
export const FoldedTile: Story = { render: (): ReactElement => <Demo open={false} /> }
