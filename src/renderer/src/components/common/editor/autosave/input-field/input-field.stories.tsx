import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InputField } from './input-field'
import { inRecord } from '@/lib/storybook/in-record'

/** A labelled autosaving one-line input with a character counter. */
const meta = {
  title: 'Common/Editor/InputField',
  component: InputField,
  args: { label: 'Сайт', value: 'https://example.com', maxLength: 200, onSave: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InputField>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Empty: Story = { args: { value: '', placeholder: 'https://' } }
export const View: Story = { decorators: [inRecord(false)] }
