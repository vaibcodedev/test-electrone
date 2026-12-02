import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { LinkedEntity } from '@shared/domain/system'
import { LinksPanel } from './links-panel'
import { RecordMode } from './record-mode'

const ENTITY = { type: 'idea', id: 'i1' } as const
const LINKS: LinkedEntity[] = [
  {
    type: 'board',
    id: 'b1',
    title: 'Редизайн сайту',
    subtitle: '3 колонки',
    linkId: 'l1',
    direction: 'out'
  },
  {
    type: 'snippet',
    id: 's1',
    title: 'Хук useDebounce',
    subtitle: 'TypeScript',
    linkId: 'l2',
    direction: 'out'
  },
  { type: 'idea', id: 'i2', title: 'Темна тема для порталу', linkId: 'l3', direction: 'in' }
]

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

const meta = {
  title: 'Common/Record/LinksPanel',
  component: LinksPanel,
  args: { entity: ENTITY },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LinksPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const WithLinks: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['links', 'list', ENTITY], LINKS]]}>
      <LinksPanel {...args} />
    </Seed>
  )
}
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['links', 'list', ENTITY], LINKS]]}>
      <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
        <LinksPanel {...args} />
      </RecordMode>
    </Seed>
  )
}
