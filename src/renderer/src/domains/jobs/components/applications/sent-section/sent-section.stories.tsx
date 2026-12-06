import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SentSection } from './sent-section'
import { DETAILS, RESUME } from '../../jobs.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

/** The «Що надіслано» section of the vacancy editor. */
const meta = {
  title: 'Domains/Jobs/Applications/SentSection',
  component: SentSection,
  args: { application: DETAILS, patch: () => undefined },
  decorators: [
    seeded([[['jobs', 'resumes'], [RESUME]]]),
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SentSection>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = { decorators: [inRecord(false)] }
export const Edit: Story = { decorators: [inRecord(true)] }
