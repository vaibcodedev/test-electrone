import type { Meta, StoryObj } from '@storybook/react-vite'
import { DOWN_BAD, DOWN_GOOD, MINUTES, PERCENT, SAME, UP } from '../review.fixtures'
import { Delta } from './delta'

const meta = { title: 'Domains/Review/Delta', component: Delta, args: { m: UP } } satisfies Meta<
  typeof Delta
>

export default meta
type Story = StoryObj<typeof meta>

export const UpIsGood: Story = {}
export const DownIsBad: Story = { args: { m: DOWN_BAD } }
export const DownIsGood: Story = { args: { m: DOWN_GOOD } }
export const Same: Story = { args: { m: SAME } }
export const Minutes: Story = { args: { m: MINUTES } }
export const Percent: Story = { args: { m: PERCENT } }
