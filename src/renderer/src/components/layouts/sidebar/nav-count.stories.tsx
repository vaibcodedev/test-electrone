import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NavCount } from './nav-count'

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

const meta = { title: 'Layouts/Sidebar/NavCount', component: NavCount } satisfies Meta<
  typeof NavCount
>

export default meta
type Story = StoryObj<typeof meta>

const counts = { idea: 24 }

export const WithCount: Story = {
  args: { type: 'idea' },
  render: (args): ReactElement => (
    <Seed entries={[[['app', 'dashboard', null], { counts }]]}>
      <div className="flex w-48 text-body">
        <span>Ідеї</span>
        <NavCount {...args} />
      </div>
    </Seed>
  )
}
/** Zero or unknown: nothing is drawn. */
export const NoCount: Story = { args: { type: 'board' } }
