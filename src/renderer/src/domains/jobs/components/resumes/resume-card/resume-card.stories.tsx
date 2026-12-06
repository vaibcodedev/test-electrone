import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { bindMenu, RecordMenuHost } from '@/components/common/record-menu'
import { resumeMenu } from '../../../model/resume-menu'
import { ResumeCard } from './'
import { BOARDS, RESUME } from '../../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Resumes/ResumeCard',
  component: ResumeCard,
  args: {
    resume: RESUME,
    boards: BOARDS,
    onPreview: () => undefined,
    menu: bindMenu(resumeMenu, RESUME, { onPreview: () => undefined })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
        <RecordMenuHost />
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
/** A long version name wraps beside «поточна»; the sites to update wrap inside their badge. */
export const LongTitle: Story = {
  args: {
    resume: {
      ...RESUME,
      title: 'Senior Frontend / React Native — версія для продуктових компаній з фінтеху',
      boards: []
    }
  }
}
export const NoSites: Story = { args: { boards: [] } }
export const Loading: Story = {
  render: (): ReactElement => <RecordCardSkeleton className="min-h-65" />
}
