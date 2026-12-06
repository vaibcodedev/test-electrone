import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StageSection } from './stage-section'
import { DETAILS, RESUME } from '../../jobs.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

/** The «Етапи» section of the vacancy editor. */
const meta = {
  title: 'Domains/Jobs/Applications/StageSection',
  component: StageSection,
  args: { applicationId: DETAILS.id, stages: DETAILS.stages },
  decorators: [
    seeded([[['jobs', 'resumes'], [RESUME]]]),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StageSection>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = { decorators: [inRecord(false)] }
export const EditEmpty: Story = {
  args: { applicationId: 'a2', stages: [] },
  decorators: [inRecord(true)]
}
