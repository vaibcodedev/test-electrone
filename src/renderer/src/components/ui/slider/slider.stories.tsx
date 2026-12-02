import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from '../slider'

const meta = {
  title: 'UI/Slider',
  component: Slider,
  args: { defaultValue: [40], max: 100, step: 1, 'aria-label': 'Значення', className: 'w-64' }
} satisfies Meta<typeof Slider>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const Range: Story = { args: { defaultValue: [20, 70] } }

export const Disabled: Story = {
  render: (args): ReactElement => <Slider {...args} disabled />
}
