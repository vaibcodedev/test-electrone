import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TextareaBlock } from './textarea-block'
import { inRecord } from '@/lib/storybook/in-record'

/** A labelled autosaving textarea with a character counter. */
const meta = {
  title: 'Common/Editor/TextareaBlock',
  component: TextareaBlock,
  args: {
    label: 'Нотатка',
    value: 'Домовились про дзвінок у четвер.',
    maxLength: 5000,
    hint: 'Бачите лише ви',
    onSave: () => undefined
  },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TextareaBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Empty: Story = { args: { value: '', placeholder: 'Нотатка…' } }
export const View: Story = { decorators: [inRecord(false)] }
