import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Mention } from '@shared/domain/mentions'
import { MentionsPanel } from './mentions-panel'

const ENTITY = { type: 'idea', id: 'i1' } as const
const MENTIONS: Mention[] = [
  {
    type: 'note',
    id: 'n1',
    title: 'Нотатки зустрічі',
    label: 'Редизайн кабінету',
    fragment: { before: 'Обговорили', after: 'та терміни першого етапу' },
    count: 1
  },
  {
    type: 'board',
    id: 'b1',
    title: 'Планування кварталу',
    label: 'Редизайн кабінету',
    fragment: { before: '…спершу', after: 'потім аналітика' },
    count: 3
  }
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
  title: 'Common/Record/MentionsPanel',
  component: MentionsPanel,
  args: { entity: ENTITY },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MentionsPanel>

export default meta
type Story = StoryObj<typeof meta>

/** No mentions: the section is not drawn at all (the canvas stays empty). */
export const Empty: Story = {}
export const WithMentions: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['mentions', 'list', ENTITY], MENTIONS]]}>
      <MentionsPanel {...args} />
    </Seed>
  )
}
