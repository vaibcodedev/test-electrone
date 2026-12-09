import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import type { Tag } from '@shared/domain/common'
import { TagFilter } from './tag-filter'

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
  title: 'Common/Record/TagFilter',
  component: TagFilter,
  args: { value: undefined, onChange: () => undefined, entityType: 'idea' },
  decorators: [
    (Story): ReactElement => (
      <Seed entries={[[['tags', 'list', { type: 'idea' }], TAGS.map((t) => ({ ...t, usage: 3 }))]]}>
        <Story />
      </Seed>
    )
  ]
} satisfies Meta<typeof TagFilter>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
export const Chosen: Story = { args: { value: 't2' } }
export const AccentTone: Story = { args: { value: 't2', tone: 'accent' } }
