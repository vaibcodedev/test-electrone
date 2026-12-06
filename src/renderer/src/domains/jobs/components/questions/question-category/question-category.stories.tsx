import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { QuestionCategory } from '@shared/domain/jobs'
import { QuestionCategoryPicker } from './question-category'

/** The category picker of the question form. */
const meta = {
  title: 'Domains/Jobs/Questions/QuestionCategory',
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

export const Technical: Story = {}
export const NonTechnical: Story = { args: { value: 'behavioral' } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
