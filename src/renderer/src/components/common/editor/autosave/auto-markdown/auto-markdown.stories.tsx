import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AutoMarkdown } from './auto-markdown'
import { inRecord } from '@/lib/storybook/in-record'

/** Autosaving Markdown field with its own label row. */
const meta = {
  title: 'Common/Editor/AutoMarkdown',
  component: AutoMarkdown,
  args: {
    value: '## Нотатка\n\n- перший пункт\n- **другий** пункт\n',
    label: 'Опис',
    onSave: () => undefined
  },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AutoMarkdown>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Empty: Story = { args: { value: '', placeholder: 'Напишіть щось…' } }
export const View: Story = { decorators: [inRecord(false)] }
