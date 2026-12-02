import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CharCount } from './char-count'

const meta = {
  title: 'Common/Form/CharCount',
  component: CharCount,
  args: { max: 200, length: 170 }
} satisfies Meta<typeof CharCount>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** 80% — quiet, 90% — warning, past the limit — destructive. The far-from-limit counter is hidden until focus. */
export const Levels: Story = {
  render: (args): ReactElement => (
    <div className="flex gap-6">
      <CharCount {...args} length={165} />
      <CharCount {...args} length={185} />
      <CharCount {...args} length={230} />
    </div>
  )
}
