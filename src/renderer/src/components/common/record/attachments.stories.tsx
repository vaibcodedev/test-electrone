import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Attachment } from '@shared/domain/system'
import { AttachmentsPanel } from './attachments'
import { RecordMode } from './record-mode'

const ENTITY = { type: 'idea', id: 'i1' } as const
const FILES: Attachment[] = [
  ['Макет-головна.png', 'image/png', 480_000],
  ['Договір.pdf', 'application/pdf', 1_250_000],
  ['Нотатки-зустрічі.md', 'text/markdown', 3_400]
].map(([originalName, mime, size], i) => ({
  id: `f${i}`,
  entityType: 'idea',
  entityId: 'i1',
  path: `files/${originalName}`,
  originalName: String(originalName),
  mime: String(mime),
  size: Number(size),
  createdAt: new Date(2026, 10, 20 + i).getTime()
}))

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
  title: 'Common/Record/AttachmentsPanel',
  component: AttachmentsPanel,
  args: { entity: ENTITY },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AttachmentsPanel>

export default meta
type Story = StoryObj<typeof meta>

/** No files yet (the mock API answers with an empty list). */
export const Empty: Story = {}
export const WithFiles: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['files', 'list', ENTITY], FILES]]}>
      <AttachmentsPanel {...args} />
    </Seed>
  )
}
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['files', 'list', ENTITY], FILES]]}>
      <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
        <AttachmentsPanel {...args} />
      </RecordMode>
    </Seed>
  )
}
