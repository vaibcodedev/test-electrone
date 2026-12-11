import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { WhatsNewState } from '@shared/domain/whats-new'
import { SidebarProvider } from '@/components/ui/sidebar'
import { FinishUpdate } from './finish-update'

const SHELL_VARS = { '--sidebar-width': '244px', '--sidebar-width-icon': '56px' } as CSSProperties

function Seed({ state, children }: { state: WhatsNewState; children: ReactNode }): ReactElement {
  const client = useQueryClient()
  useState(() => client.setQueryData(['whatsNew', 'state', null], state))
  return <>{children}</>
}

const meta = { title: 'Layouts/Sidebar/FinishUpdate', component: FinishUpdate } satisfies Meta<
  typeof FinishUpdate
>

export default meta
type Story = StoryObj<typeof meta>

const STATE: WhatsNewState = {
  version: '0.1.0-beta.94',
  open: false,
  from: '0.1.0-beta.91',
  pending: 2,
  actions: []
}

function Demo({ pending, open = true }: { pending: number; open?: boolean }): ReactElement {
  return (
    <Seed state={{ ...STATE, pending }}>
      <SidebarProvider open={open} className="min-h-0 w-auto bg-sidebar py-2" style={SHELL_VARS}>
        <div className={open ? 'w-(--sidebar-width)' : 'w-(--sidebar-width-icon)'}>
          <FinishUpdate />
        </div>
      </SidebarProvider>
    </Seed>
  )
}

export const TwoSteps: Story = { render: (): ReactElement => <Demo pending={2} /> }
export const OneStep: Story = { render: (): ReactElement => <Demo pending={1} /> }
export const Folded: Story = { render: (): ReactElement => <Demo pending={1} open={false} /> }
/** Nothing waits for the person: nothing is drawn. */
export const Done: Story = { render: (): ReactElement => <Demo pending={0} /> }
