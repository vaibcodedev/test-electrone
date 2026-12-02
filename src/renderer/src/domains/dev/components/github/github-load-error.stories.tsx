import type { Meta, StoryObj } from '@storybook/react-vite'
import { GithubLoadError } from './github-load-error'

const meta = {
  title: 'Domains/Dev/Github/GithubLoadError',
  component: GithubLoadError,
  args: {
    error: new Error('Перевищено ліміт запитів GitHub. Спробуйте за годину.'),
    onRetry: () => undefined
  }
} satisfies Meta<typeof GithubLoadError>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
