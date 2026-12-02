import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RULE, WORD, WORD_DUE, WORD_NEW } from '../english.fixtures'
import { Repetition } from './repetition'

const meta = {
  title: 'Domains/English/Repetition',
  component: Repetition,
  args: { word: WORD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Repetition>

export default meta
type Story = StoryObj<typeof meta>

export const Reviewed: Story = {}
export const WithLapses: Story = { args: { word: WORD_DUE } }
export const NeverReviewed: Story = { args: { word: WORD_NEW } }
export const NeverReviewedRule: Story = { args: { word: { ...RULE, lastReviewedAt: null } } }
