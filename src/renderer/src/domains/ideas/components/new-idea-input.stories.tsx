import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewIdeaInput } from './new-idea-input'

const meta = {
  title: 'Domains/Ideas/NewIdeaInput',
  component: NewIdeaInput,
  args: { onCreated: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NewIdeaInput>

export default meta
type Story = StoryObj<typeof meta>

/** «+» stays off while the title is empty. */
export const Empty: Story = {}
