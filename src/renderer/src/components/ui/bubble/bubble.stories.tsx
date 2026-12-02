import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Bubble, BubbleContent, BubbleGroup } from '../bubble'

const VARIANTS = [
  'default',
  'secondary',
  'muted',
  'outline',
  'answer',
  'ghost',
  'destructive'
] as const

const meta = { title: 'UI/Bubble', component: Bubble } satisfies Meta<typeof Bubble>

export default meta
type Story = StoryObj<typeof meta>

export const Variants: Story = {
  render: (): ReactElement => (
    <BubbleGroup className="max-w-md">
      {VARIANTS.map((variant) => (
        <Bubble key={variant} variant={variant}>
          <BubbleContent>Варіант «{variant}»</BubbleContent>
        </Bubble>
      ))}
    </BubbleGroup>
  )
}

export const Aligned: Story = {
  render: (): ReactElement => (
    <BubbleGroup className="max-w-md">
      <Bubble variant="answer">
        <BubbleContent>Відповідь асистента займає всю ширину колонки.</BubbleContent>
      </Bubble>
      <Bubble align="end">
        <BubbleContent>Повідомлення користувача праворуч.</BubbleContent>
      </Bubble>
    </BubbleGroup>
  )
}
