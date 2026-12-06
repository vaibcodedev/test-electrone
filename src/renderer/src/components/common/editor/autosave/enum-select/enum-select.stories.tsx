import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EnumSelect } from './enum-select'

type Status = 'idea' | 'work' | 'done'

const OPTIONS: { value: Status; label: string }[] = [
  { value: 'idea', label: 'Ідея' },
  { value: 'work', label: 'В роботі' },
  { value: 'done', label: 'Готово' }
]

function Demo({ size }: { size?: 'sm' | 'default' }): ReactElement {
  const [value, setValue] = useState<Status>('work')
  return (
    <div className="w-60">
      <EnumSelect
        options={OPTIONS}
        value={value}
        onChange={setValue}
        ariaLabel="Статус"
        size={size}
      />
    </div>
  )
}

/** A dropdown for longer enums; `sm` in a narrow aside column. */
const meta = {
  title: 'Common/Editor/EnumSelect',
  component: Demo
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Small: Story = { args: { size: 'sm' } }
