import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { GAP_CARD, PRONOUNCE, RULE } from '../english.fixtures'
import { GapReviewCard } from './gap-review-card'

const meta = {
  title: 'Domains/English/GapReviewCard',
  component: GapReviewCard,
  args: {
    rule: RULE,
    card: GAP_CARD,
    revealed: false,
    onReveal: () => undefined,
    pronounce: PRONOUNCE
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-160">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GapReviewCard>

export default meta
type Story = StoryObj<typeof meta>

export const Question: Story = {}
export const Revealed: Story = { args: { revealed: true } }
