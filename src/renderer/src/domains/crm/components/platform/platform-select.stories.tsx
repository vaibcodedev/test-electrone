import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlatformSelect } from './platform-select'
import { PLATFORMS } from '../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Platform/PlatformSelect',
  component: PlatformSelect,
  args: { value: 'pl1', onChange: () => undefined, 'aria-label': 'Платформа' },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlatformSelect>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<string | null>(null)
  return <PlatformSelect aria-label="Платформа" value={value} onChange={setValue} />
}

export const Selected: Story = {}
export const Direct: Story = { args: { value: null } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
