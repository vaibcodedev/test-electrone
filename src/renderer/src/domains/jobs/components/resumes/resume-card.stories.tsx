import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResumeCard } from './resume-card'
import { BOARDS, RESUME } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Resumes/ResumeCard',
  component: ResumeCard,
  args: { resume: RESUME, boards: BOARDS, onPreview: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ResumeCard>

export default meta
type Story = StoryObj<typeof meta>

export const Current: Story = {}
export const Old: Story = {
  args: {
    resume: {
      ...RESUME,
      isCurrent: false,
      changes: '',
      sent: 0,
      replied: 0,
      replyRate: 0,
      boards: []
    }
  }
}
export const NonPdf: Story = {
  args: { resume: { ...RESUME, fileName: 'resume.docx', mime: 'application/msword' } }
}
export const LongNotes: Story = {
  args: { resume: { ...RESUME, changes: 'Переписано досвід та проєкти. '.repeat(12) } }
}
