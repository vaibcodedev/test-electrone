import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DomainSettingsCards } from './domain-settings-cards'

const meta = {
  title: 'Domains/Settings/DomainSettingsCards',
  component: DomainSettingsCards,
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-3xl flex-col gap-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DomainSettingsCards>

export default meta
type Story = StoryObj<typeof meta>

/** The cards the domains add to the settings page (GitHub, the browser extension) in their default state. */
export const Default: Story = {}
