import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { INFO } from '../settings.fixtures'
import { DataSection } from './data-section'

const meta = {
  title: 'Domains/Settings/DataSection',
  component: DataSection,
  args: { info: INFO },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DataSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Loading: Story = { args: { info: undefined } }
