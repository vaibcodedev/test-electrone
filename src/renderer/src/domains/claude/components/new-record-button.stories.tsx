import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewRecordButton } from './new-record-button'

const meta = {
  title: 'Domains/Claude/NewRecordButton',
  component: NewRecordButton,
  args: {
    kind: undefined,
    pending: false,
    onCreate: () => undefined,
    onCreateKind: () => undefined
  }
} satisfies Meta<typeof NewRecordButton>

export default meta
type Story = StoryObj<typeof meta>

export const AnyKind: Story = {}
export const Prompt: Story = { args: { kind: 'prompt' } }
export const Pending: Story = { args: { kind: 'skill', pending: true } }
