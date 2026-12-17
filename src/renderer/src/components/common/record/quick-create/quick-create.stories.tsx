import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuickCreate } from './'

const meta = {
  title: 'Common/Record/QuickCreate',
  component: QuickCreate,
  args: {
    label: 'Нова проблема',
    placeholder: 'Нова проблема — назва й Enter',
    pending: false,
    create: () => Promise.resolve({ id: 'x' }),
    onCreated: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuickCreate>

export default meta
type Story = StoryObj<typeof meta>

/** «+» stays off while the title is empty. */
export const Empty: Story = {}
export const Creating: Story = { args: { pending: true } }
