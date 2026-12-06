import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuestionText } from './question-text'
import { inRecord } from '@/lib/storybook/in-record'

/** The question text of the question form. */
const meta = {
  title: 'Domains/Jobs/Questions/QuestionText',
  component: QuestionText,
  args: { value: 'У чому різниця між useMemo і useCallback?', onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuestionText>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = { decorators: [inRecord(true)] }
export const View: Story = { decorators: [inRecord(false)] }
