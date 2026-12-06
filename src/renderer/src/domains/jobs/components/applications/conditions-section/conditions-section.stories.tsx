import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ConditionsSection } from './conditions-section'
import { DETAILS, DETAILS_BARE, RESUME } from '../../jobs.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

/** The «Умови» section of the vacancy editor. */
const meta = {
  title: 'Domains/Jobs/Applications/ConditionsSection',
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

export const View: Story = { decorators: [inRecord(false)] }
export const Edit: Story = { decorators: [inRecord(true)] }
export const Empty: Story = {
  args: { application: DETAILS_BARE },
  decorators: [inRecord(false)]
}
