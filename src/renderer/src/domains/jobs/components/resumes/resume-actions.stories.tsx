import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RESUME } from '../jobs.fixtures'
import { ResumeActions } from './resume-actions'

const meta = {
  title: 'Domains/Jobs/Resumes/ResumeActions',
  component: ResumeActions,
  args: { resume: RESUME },
  decorators: [
    (Story): ReactElement => (
      <div className="flex gap-1">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ResumeActions>

export default meta
type Story = StoryObj<typeof meta>

/** The current version: only «Видалити версію». */
export const Current: Story = {}
export const Old: Story = { args: { resume: { ...RESUME, isCurrent: false } } }
