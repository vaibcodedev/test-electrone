import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListEnd } from './list-end'

const meta = {
  title: 'Common/Data/ListEnd',
  component: ListEnd,
  args: { loading: false, total: 57 }
} satisfies Meta<typeof ListEnd>

export default meta
type Story = StoryObj<typeof meta>

/** A long list is complete: «Це всі 57 записів». */
export const Complete: Story = {}

export const OneRecord: Story = { args: { total: 1 } }

export const LoadingMore: Story = { args: { loading: true } }
