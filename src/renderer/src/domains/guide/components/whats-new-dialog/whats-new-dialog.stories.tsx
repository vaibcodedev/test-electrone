import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { WhatsNewState } from '@shared/domain/whats-new'
import { useUi } from '@/stores/ui-store'
import { AFTER_UPDATE_STEPS } from '../../guide.fixtures'
import { WhatsNewDialog } from './'

function Seed({ state, children }: { state: WhatsNewState; children: ReactNode }): ReactElement {
  const client = useQueryClient()
  useState(() => {
    client.setQueryData(['whatsNew', 'state', null], state)
    useUi.setState({ whatsNewOpen: true })
  })
  return <>{children}</>
}

const meta = { title: 'Domains/Guide/WhatsNewDialog', component: WhatsNewDialog } satisfies Meta<
  typeof WhatsNewDialog
>

export default meta
type Story = StoryObj<typeof meta>

const STATE: WhatsNewState = {
  version: '0.1.0-beta.94',
  open: true,
  from: '0.1.0-beta.91',
  actions: AFTER_UPDATE_STEPS,
  pending: 2
}

/** Right after an update: the steps, then the notes. */
export const AfterUpdate: Story = {
  render: (): ReactElement => (
    <Seed state={STATE}>
      <WhatsNewDialog />
    </Seed>
  )
}

/** Reopened from the guide: only the notes. */
export const NotesOnly: Story = {
  render: (): ReactElement => (
    <Seed state={{ ...STATE, open: false, actions: [], pending: 0 }}>
      <WhatsNewDialog />
    </Seed>
  )
}
