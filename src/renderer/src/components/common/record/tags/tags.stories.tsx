import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import type { Tag } from '@shared/domain/common'
import { RecordMode } from '../record-mode'
import { TagsSection } from './tags'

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
  title: 'Common/Record/TagsSection',
  component: TagsSection,
  args: { value: TAGS.slice(0, 2), onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <Seed entries={[[['tags', 'list', null], TAGS.map((t) => ({ ...t, usage: 3 }))]]}>
        <div className="w-72">
          <Story />
        </div>
      </Seed>
    )
  ]
} satisfies Meta<typeof TagsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Editing: Story = {}
export const EmptyEditing: Story = { args: { value: [] } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <TagsSection {...args} />
    </RecordMode>
  )
}
/** A record without tags shows no section at all while reading (the canvas stays empty). */
export const ViewModeEmpty: Story = {
  args: { value: [] },
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <TagsSection {...args} />
    </RecordMode>
  )
}
