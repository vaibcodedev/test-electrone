import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AutoCode } from './auto-code'
import { inRecord } from '@/lib/storybook/in-record'

/** Autosaving code editor (CodeMirror), framed like the other fields. */
const meta = {
  title: 'Common/Editor/AutoCode',
  component: AutoCode,
  args: {
    value: 'export const sum = (a: number, b: number): number => a + b\n',
    language: 'typescript',
    lineNumbers: true,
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
} satisfies Meta<typeof AutoCode>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Empty: Story = { args: { value: '', placeholder: 'Код…' } }
export const OverLimit: Story = { args: { maxLength: 20 } }
/** Reading an empty field draws nothing. */
export const ViewEmpty: Story = { args: { value: '' }, decorators: [inRecord(false)] }
