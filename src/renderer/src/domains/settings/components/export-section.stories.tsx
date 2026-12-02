import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExportSection } from './export-section'

const meta = {
  title: 'Domains/Settings/ExportSection',
  component: ExportSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExportSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
