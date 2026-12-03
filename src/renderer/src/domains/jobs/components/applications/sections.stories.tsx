import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ConditionsSection } from './conditions-section'
import { SentSection } from './sent-section'
import { StageSection } from './stage-section'
import { DETAILS, DETAILS_BARE, RESUME } from '../jobs.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

/** The sections of the vacancy editor: «Умови», «Що надіслано», «Етапи». */
const meta = {
  title: 'Domains/Jobs/Applications/Sections',
  component: ConditionsSection,
  args: { application: DETAILS, patch: () => undefined },
  decorators: [
    seeded([[['jobs', 'resumes'], [RESUME]]]),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ConditionsSection>

export default meta
type Story = StoryObj<typeof meta>

export const ConditionsView: Story = { decorators: [inRecord(false)] }
export const ConditionsEdit: Story = { decorators: [inRecord(true)] }
export const ConditionsEmpty: Story = {
  args: { application: DETAILS_BARE },
  decorators: [inRecord(false)]
}
export const SentView: Story = {
  decorators: [inRecord(false)],
  render: (args): ReactElement => <SentSection {...args} />
}
export const SentEdit: Story = {
  decorators: [inRecord(true)],
  render: (args): ReactElement => <SentSection {...args} />
}
export const StagesView: Story = {
  decorators: [inRecord(false)],
  render: (args): ReactElement => (
    <StageSection applicationId={args.application.id} stages={args.application.stages} />
  )
}
export const StagesEditEmpty: Story = {
  decorators: [inRecord(true)],
  render: (): ReactElement => <StageSection applicationId="a2" stages={[]} />
}
