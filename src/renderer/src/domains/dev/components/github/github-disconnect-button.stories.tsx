import type { Meta, StoryObj } from '@storybook/react-vite'
import { GithubDisconnectButton } from './github-disconnect-button'

const meta = {
  title: 'Domains/Dev/Github/GithubDisconnectButton',
  component: GithubDisconnectButton
} satisfies Meta<typeof GithubDisconnectButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Small: Story = { args: { size: 'sm' } }
