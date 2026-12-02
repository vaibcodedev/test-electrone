import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { GithubTokenField } from './github-token-field'

const meta = {
  title: 'Domains/Dev/Github/GithubTokenField',
  component: GithubTokenField,
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GithubTokenField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Compact: Story = { args: { compact: true, submitVariant: 'subtle' } }
