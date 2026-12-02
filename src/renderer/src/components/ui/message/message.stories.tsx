import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar, AvatarFallback } from '../avatar'
import { Bubble, BubbleContent } from '../bubble'
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader
} from '../message'

const meta = { title: 'UI/Message', component: Message } satisfies Meta<typeof Message>

export default meta
type Story = StoryObj<typeof meta>

export const Conversation: Story = {
  render: (): ReactElement => (
    <MessageGroup className="max-w-lg gap-4">
      <Message>
        <MessageAvatar>
          <Avatar size="sm">
            <AvatarFallback>ШІ</AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <MessageHeader>Асистент</MessageHeader>
          <Bubble variant="answer">
            <BubbleContent>Чим допомогти?</BubbleContent>
          </Bubble>
          <MessageFooter>10:24</MessageFooter>
        </MessageContent>
      </Message>
      <Message align="end">
        <MessageContent>
          <Bubble align="end">
            <BubbleContent>Покажи ідеї за тиждень.</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageGroup>
  )
}
