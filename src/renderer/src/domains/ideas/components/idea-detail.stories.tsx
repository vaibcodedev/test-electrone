import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { IDEA, IDEA_INBOX, IDEA_ON_BOARD } from '../ideas.fixtures'
import { IdeaDetail } from './idea-detail'

const meta = {
  title: 'Domains/Ideas/IdeaDetail',
  component: IdeaDetail,
  args: { idea: IDEA, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-140 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IdeaDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NearlyEmpty: Story = { args: { idea: IDEA_INBOX } }
export const OnBoard: Story = { args: { idea: IDEA_ON_BOARD } }
