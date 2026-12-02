import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { GithubGuide } from './github-guide'

const meta = {
  title: 'Domains/Dev/Github/GithubGuide',
  component: GithubGuide,
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GithubGuide>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
