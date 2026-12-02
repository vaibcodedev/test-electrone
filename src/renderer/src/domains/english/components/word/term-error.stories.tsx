import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { TermError } from './term-error'

const meta = {
  title: 'Domains/English/TermError',
  component: TermError,
  args: { id: 'term-error', empty: true },
  decorators: [
    (Story): ReactElement => (
      <RecordMode mode={{ editing: true, setEditing: () => undefined }}>
        <Story />
      </RecordMode>
    )
  ]
} satisfies Meta<typeof TermError>

export default meta
type Story = StoryObj<typeof meta>

export const EmptyTerm: Story = {}
/** A filled term renders nothing. */
export const Filled: Story = { args: { empty: false } }
