import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Kbd, KbdGroup } from '../kbd'

const meta = { title: 'UI/Kbd', component: Kbd } satisfies Meta<typeof Kbd>

export default meta
type Story = StoryObj<typeof meta>

export const Single: Story = { args: { children: 'N' } }

export const Combination: Story = {
  render: (): ReactElement => (
    <KbdGroup>
      <Kbd>Ctrl</Kbd>
      <Kbd>K</Kbd>
    </KbdGroup>
  )
}
