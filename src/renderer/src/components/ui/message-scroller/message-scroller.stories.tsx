import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bubble, BubbleContent } from '../bubble'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '../message-scroller'

const meta = {
  title: 'UI/MessageScroller',
  component: MessageScroller
} satisfies Meta<typeof MessageScroller>

export default meta
type Story = StoryObj<typeof meta>

/** Scroll up: the round «до останнього» button appears. */
export const Thread: Story = {
  render: (): ReactElement => (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <MessageScroller className="h-72 w-96 rounded-2xl border">
        <MessageScrollerViewport aria-label="Повідомлення" className="px-4">
          <MessageScrollerContent className="gap-3 py-4" aria-label="Повідомлення">
            {Array.from({ length: 12 }, (_, i) => (
              <MessageScrollerItem key={i} messageId={`m${i}`}>
                <Bubble align={i % 2 ? 'end' : 'start'}>
                  <BubbleContent>Повідомлення {i + 1}</BubbleContent>
                </Bubble>
              </MessageScrollerItem>
            ))}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
