import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { UpdateStatus } from '@shared/domain/system'
import { SidebarProvider } from '@/components/ui/sidebar'
import { UpdateBanner } from './update-banner'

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

const meta = { title: 'Layouts/Sidebar/UpdateBanner', component: UpdateBanner } satisfies Meta<
  typeof UpdateBanner
>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ status, open = true }: { status: UpdateStatus; open?: boolean }): ReactElement {
  return (
    <Seed entries={[[['updates', 'status', null], status]]}>
      <SidebarProvider open={open} className="min-h-0 w-auto bg-sidebar py-2" style={SHELL_VARS}>
        <div className={open ? 'w-(--sidebar-width)' : 'w-(--sidebar-width-icon)'}>
          <UpdateBanner />
        </div>
      </SidebarProvider>
    </Seed>
  )
}

export const Available: Story = {
  render: (): ReactElement => <Demo status={{ state: 'available', version: '0.1.0-beta.73' }} />
}
export const Downloading: Story = {
  render: (): ReactElement => <Demo status={{ state: 'downloading', percent: 42 }} />
}
export const Ready: Story = {
  render: (): ReactElement => <Demo status={{ state: 'ready', version: '0.1.0-beta.73' }} />
}
export const FoldedReady: Story = {
  render: (): ReactElement => (
    <Demo status={{ state: 'ready', version: '0.1.0-beta.73' }} open={false} />
  )
}
/** No update: nothing is drawn. */
export const Idle: Story = { render: (): ReactElement => <Demo status={{ state: 'idle' }} /> }
