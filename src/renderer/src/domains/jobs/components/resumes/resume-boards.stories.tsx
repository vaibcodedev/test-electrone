import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BOARDS, RESUME } from '../jobs.fixtures'
import { ResumeBoards } from './resume-boards'

const meta = {
  title: 'Domains/Jobs/Resumes/ResumeBoards',
  component: ResumeBoards,
  args: {
    resume: RESUME,
    boards: BOARDS,
    uploadedOn: new Map(RESUME.boards.map((b) => [b.boardId, b.uploadedAt]))
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ResumeBoards>

export default meta
type Story = StoryObj<typeof meta>

export const Some: Story = {}
export const None: Story = { args: { uploadedOn: new Map() } }
