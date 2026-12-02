import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Kbd } from './kbd'

const meta = {
  title: 'Common/Data/Kbd',
  component: Kbd,
  args: { children: 'N' }
} satisfies Meta<typeof Kbd>

export default meta
type Story = StoryObj<typeof meta>

export const Single: Story = {}

export const Combination: Story = {
  render: (): ReactElement => (
    <span className="flex items-center gap-1 text-body">
      <Kbd>Ctrl</Kbd>+<Kbd>K</Kbd>
    </span>
  )
}
