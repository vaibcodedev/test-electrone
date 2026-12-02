import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Composer } from './composer'

const meta = {
  title: 'Domains/AiChat/Composer',
  component: Composer,
  args: { context: null, onSubmit: () => undefined, disabledReason: null },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Composer>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const WithRecordContext: Story = { args: { context: { type: 'note', id: 'n1' } } }
export const Disabled: Story = { args: { disabledReason: 'Додайте ключ у налаштуваннях' } }
