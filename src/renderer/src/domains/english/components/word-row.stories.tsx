import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RULE, WORD, WORD_DUE, WORD_HUGE, WORD_NEW } from './english.fixtures'
import { WordRow } from './word-row'

const meta = {
  title: 'Domains/English/WordRow',
  component: WordRow,
  args: { word: WORD, active: false, now: Date.now(), showKind: true, onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WordRow>

export default meta
type Story = StoryObj<typeof meta>

export const Learned: Story = {}
export const Active: Story = { args: { active: true } }
export const NewWord: Story = { args: { word: WORD_NEW } }
export const DueToday: Story = { args: { word: WORD_DUE } }
export const GrammarRule: Story = { args: { word: RULE } }
export const Huge: Story = { args: { word: WORD_HUGE } }
export const WithoutKind: Story = { args: { showKind: false } }
