import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MenuSection } from './menu-section'

const meta = {
  title: 'Domains/Settings/MenuSection',
  component: MenuSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MenuSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
