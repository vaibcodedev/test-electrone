import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AskedQuestions } from './asked-questions'
import { LangDifficultyRow } from './lang-difficulty-row'
import { QUESTION, QUESTION_NEW } from '../jobs.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Jobs/Questions/AskedQuestions',
  component: AskedQuestions,
  args: { questions: [QUESTION, QUESTION_NEW], applicationId: 'a1', companyId: 'co1' },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AskedQuestions>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = { decorators: [inRecord(false)] }
export const Edit: Story = { decorators: [inRecord(true)] }
export const EmptyEdit: Story = { args: { questions: [] }, decorators: [inRecord(true)] }
export const EmptyView: Story = { args: { questions: [] }, decorators: [inRecord(false)] }
export const WithMore: Story = {
  args: { more: { hasMore: true, loadingMore: false, loadMore: () => undefined } },
  decorators: [inRecord(false)]
}
export const LanguageRow: Story = {
  decorators: [inRecord(false)],
  render: (): ReactElement => (
    <LangDifficultyRow>
      <span className="text-body">Українська</span>
      <span className="text-body">Складність 2</span>
    </LangDifficultyRow>
  )
}
