import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { AI_STATUS, AI_STATUS_OFF, AI_STATUS_PAID } from '../../settings.fixtures'
import { AiSection } from './'

const meta = {
  title: 'Domains/Settings/AiSection',
  component: AiSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AiSection>

export default meta
type Story = StoryObj<typeof meta>

export const Enabled: Story = { decorators: [seeded([[['ai', 'status', null], AI_STATUS]])] }
export const Disabled: Story = { decorators: [seeded([[['ai', 'status', null], AI_STATUS_OFF]])] }
export const Paid: Story = { decorators: [seeded([[['ai', 'status', null], AI_STATUS_PAID]])] }
