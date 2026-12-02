import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import type { Tag } from '@shared/domain/common'
import { EntityAside } from './entity-aside'
import { RecordMode } from './record-mode'

const ENTITY = { type: 'idea', id: 'i1' } as const
const TAGS: Tag[] = [
  { id: 't1', name: 'Фронтенд', color: PALETTE[0], createdAt: 1 },
  { id: 't2', name: 'Дизайн', color: PALETTE[3], createdAt: 2 },
  {
    id: 't3',
    name: 'Дуже довга назва мітки для перевірки обрізання',
    color: PALETTE[5],
    createdAt: 3
  },
  { id: 't4', name: 'Без кольору', color: null, createdAt: 4 }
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
  title: 'Common/Record/EntityAside',
  component: EntityAside,
  args: {
    entity: ENTITY,
    tags: TAGS.slice(0, 2),
    onTagsChange: () => undefined,
    createdAt: new Date(2026, 10, 1).getTime(),
    updatedAt: new Date(2026, 10, 25).getTime()
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EntityAside>

export default meta
type Story = StoryObj<typeof meta>

export const Editing: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['tags', 'list', null], TAGS]]}>
      <EntityAside {...args} />
    </Seed>
  )
}
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <EntityAside {...args} />
    </RecordMode>
  )
}
export const WithoutFiles: Story = { args: { files: false, tags: undefined } }
