import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RESUME } from '../jobs.fixtures'
import { ResumeFileRow } from './resume-file-row'

const meta = {
  title: 'Domains/Jobs/Resumes/ResumeFileRow',
  component: ResumeFileRow,
  args: { resume: RESUME, onPreview: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ResumeFileRow>

export default meta
type Story = StoryObj<typeof meta>

export const Attached: Story = {}
export const NoFile: Story = {
  args: { resume: { ...RESUME, filePath: '', fileName: '', size: 0 } }
}
/** Not a PDF: no preview, the name is plain text. */
export const NotPdf: Story = {
  args: {
    resume: {
      ...RESUME,
      fileName: 'resume-with-a-very-long-file-name-final-v3.docx',
      mime: 'application/msword'
    }
  }
}
