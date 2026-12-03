import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { QuestionCategory } from '@shared/domain/jobs'
import { QuestionCategoryPicker } from './question-category'
import { QuestionText } from './question-text'
import { inRecord } from '@/lib/storybook/in-record'

/** Fields of the question form: the category picker and the question text. */
const meta = {
  title: 'Domains/Jobs/Questions/Fields',
  component: QuestionCategoryPicker,
  args: { value: 'technical', onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuestionCategoryPicker>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<QuestionCategory>('behavioral')
  return <QuestionCategoryPicker value={value} onChange={setValue} />
}

export const CategoryTechnical: Story = {}
export const CategoryNonTechnical: Story = { args: { value: 'behavioral' } }
export const CategoryInteractive: Story = { render: (): ReactElement => <Demo /> }
export const TextEdit: Story = {
  decorators: [inRecord(true)],
  render: (): ReactElement => (
    <QuestionText value="У чому різниця між useMemo і useCallback?" onChange={() => undefined} />
  )
}
export const TextView: Story = {
  decorators: [inRecord(false)],
  render: (): ReactElement => (
    <QuestionText value="У чому різниця між useMemo і useCallback?" onChange={() => undefined} />
  )
}
