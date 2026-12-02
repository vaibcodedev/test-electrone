import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { IDEA, IDEA_DROPPED, IDEA_INBOX, IDEA_LONG, IDEA_ON_BOARD } from '../ideas.fixtures'
import { ideaMenu } from '../model/menu'
import { IdeaRow } from './idea-row'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Ideas/IdeaRow',
  component: IdeaRow,
  args: {
    idea: IDEA,
    active: false,
    onClick: noop,
    menu: bindMenu(ideaMenu, IDEA, { onOpen: noop })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IdeaRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Active: Story = { args: { active: true } }
export const Inbox: Story = { args: { idea: IDEA_INBOX } }
export const OnBoard: Story = { args: { idea: IDEA_ON_BOARD } }
export const Dropped: Story = { args: { idea: IDEA_DROPPED } }
export const LongText: Story = { args: { idea: IDEA_LONG } }
