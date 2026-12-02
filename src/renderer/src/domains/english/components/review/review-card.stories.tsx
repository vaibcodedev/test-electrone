import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PRONOUNCE, WORD, WORD_HUGE, WORD_NEW } from '../english.fixtures'
import { ReviewCard } from './review-card'

const meta = {
  title: 'Domains/English/ReviewCard',
  component: ReviewCard,
  args: { word: WORD, revealed: false, onReveal: () => undefined, pronounce: PRONOUNCE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-160">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ReviewCard>

export default meta
type Story = StoryObj<typeof meta>

export const Question: Story = {}
export const Revealed: Story = { args: { revealed: true } }
export const NearlyEmpty: Story = { args: { word: WORD_NEW, revealed: true } }
export const Huge: Story = { args: { word: WORD_HUGE, revealed: true } }
