import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DndContext } from '@dnd-kit/core'
import { Card } from '@/components/ui/card'
import { DropZone } from './'

const meta = {
  title: 'Common/Data/DropZone',
  component: DropZone,
  args: { id: 'status:replied' },
  decorators: [
    (Story): ReactElement => (
      <DndContext>
        <div className="w-72 rounded-3xl bg-surface p-2">
          <Story />
        </div>
      </DndContext>
    )
  ]
} satisfies Meta<typeof DropZone>

export default meta
type Story = StoryObj<typeof meta>

/** The lime tint with a ring appears while a dragged card is over the zone (needs a real drag, so not shown here). */
export const WithCards: Story = {
  render: (args): ReactElement => (
    <DropZone {...args}>
      <Card className="p-3 text-body">Senior React · Acme</Card>
      <Card className="p-3 text-body">Frontend · Globex</Card>
    </DropZone>
  )
}

/** A funnel column with no cards. */
export const Empty: Story = { args: { empty: true } }

/** `compact`: a lane inside the collapsed «Закриті» column. */
export const Compact: Story = {
  args: { compact: true },
  render: (args): ReactElement => (
    <DropZone {...args}>
      <Card className="p-3 text-body">Відмова · Initech</Card>
    </DropZone>
  )
}
