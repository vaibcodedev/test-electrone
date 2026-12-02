import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { CAPTURE_OFF, CAPTURE_PAIRED } from '../../dev.fixtures'
import { ExtensionSettingsCard } from './extension-settings-card'

const meta = {
  title: 'Domains/Dev/Settings/ExtensionSettingsCard',
  component: ExtensionSettingsCard,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExtensionSettingsCard>

export default meta
type Story = StoryObj<typeof meta>

export const Off: Story = { decorators: [seeded([[['capture', 'info', null], CAPTURE_OFF]])] }
export const Paired: Story = {
  decorators: [seeded([[['capture', 'info', null], CAPTURE_PAIRED]])]
}
