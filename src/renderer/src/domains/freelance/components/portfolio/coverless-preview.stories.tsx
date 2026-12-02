import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CoverlessPreview } from './coverless-preview'
import { CASE, CASE_BARE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Portfolio/CoverlessPreview',
  component: CoverlessPreview,
  args: { c: CASE },
  decorators: [
    (Story): ReactElement => (
      <div className="h-40 w-64 rounded-2xl bg-surface">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CoverlessPreview>

export default meta
type Story = StoryObj<typeof meta>

export const WithText: Story = {}
export const NoText: Story = { args: { c: CASE_BARE } }
