import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListError } from './list-error'

const meta = {
  title: 'Common/Data/ListError',
  component: ListError
} satisfies Meta<typeof ListError>

export default meta
type Story = StoryObj<typeof meta>

export const WithRetry: Story = { args: { onRetry: () => undefined } }

export const WithoutRetry: Story = {}
