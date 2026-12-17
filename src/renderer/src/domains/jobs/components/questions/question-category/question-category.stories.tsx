import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { QuestionCategory } from '@shared/domain/jobs'
import { QuestionCategoryPicker } from './question-category'

/** The category chips of the question's property row. */
const meta = {
  title: 'Domains/Jobs/Questions/QuestionCategory',
  component: QuestionCategoryPicker,
  args: { value: 'technical', onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-96 flex-wrap gap-2">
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

export const Technical: Story = {}
export const NonTechnical: Story = { args: { value: 'behavioral' } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
