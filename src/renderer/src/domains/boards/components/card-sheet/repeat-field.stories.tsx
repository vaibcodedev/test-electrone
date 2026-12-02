import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { CardRepeat } from '@shared/domain/boards'
import { RecordMode } from '@/components/common/record/record-mode'
import { RepeatField } from './repeat-field'

function Stateful({
  initial,
  dueAt,
  editing
}: {
  initial: CardRepeat | null
  dueAt: number | null
  editing: boolean
}): ReactElement {
  const [value, setValue] = useState<CardRepeat | null>(initial)
  return (
    <RecordMode mode={{ editing, setEditing: () => undefined }}>
      <div className="grid w-120 grid-cols-2 gap-4">
        <RepeatField value={value} dueAt={dueAt} onChange={setValue} />
      </div>
    </RecordMode>
  )
}

const meta = {
  title: 'Domains/Boards/RepeatField',
  component: Stateful,
  args: { initial: null, dueAt: Date.now(), editing: true }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const None: Story = {}
export const Weekly: Story = { args: { initial: { freq: 'weekly', days: [1, 3, 5] } } }
export const Monthly: Story = { args: { initial: { freq: 'monthly', day: 31 } } }
export const DailyView: Story = { args: { initial: { freq: 'daily' }, editing: false } }
