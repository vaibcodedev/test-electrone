import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlatformName } from './platform-name'
import { PLATFORMS } from '../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Platform/PlatformName',
  component: PlatformName,
  args: { platformId: 'pl1' },
  decorators: [seeded([[['platforms', 'list'], PLATFORMS]])]
} satisfies Meta<typeof PlatformName>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Truncated: Story = {
  args: { platformId: 'gone', name: 'Дуже довга назва видаленого майданчика для фрілансерів' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-48">
        <Story />
      </div>
    )
  ]
}
export const Direct: Story = { args: { platformId: null } }
