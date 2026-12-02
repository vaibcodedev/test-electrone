import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RULE, WORD, WORD_HUGE, WORD_NEW } from '../english.fixtures'
import { WordDetail } from './word-detail'

const meta = {
  title: 'Domains/English/WordDetail',
  component: WordDetail,
  args: { word: WORD, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-190 w-120 overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WordDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Learned: Story = {}
export const NewWord: Story = { args: { word: WORD_NEW } }
export const GrammarRule: Story = { args: { word: RULE } }
export const Huge: Story = { args: { word: WORD_HUGE } }
