import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AutoTitle } from './auto-title'
import { inRecord } from '@/lib/storybook/in-record'

/** The record's title: saved after a pause, never saved empty. */
const meta = {
  title: 'Common/Editor/AutoTitle',
  component: AutoTitle,
  args: { value: 'Редизайн кабінету', placeholder: 'Назва', onSave: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AutoTitle>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Empty: Story = { args: { value: '' } }
export const View: Story = { decorators: [inRecord(false)] }
