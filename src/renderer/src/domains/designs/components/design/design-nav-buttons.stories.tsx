import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { DesignNavButtons } from './design-nav-buttons'

const go = (): void => undefined

const meta = {
  title: 'Domains/Designs/DesignNavButtons',
  component: DesignNavButtons,
  args: { nav: { prev: 'd1', next: 'd3', go } },
  decorators: [
    (Story): ReactElement => (
      <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
        <Story />
      </RecordMode>
    )
  ]
} satisfies Meta<typeof DesignNavButtons>

export default meta
type Story = StoryObj<typeof meta>

export const Middle: Story = {}
export const First: Story = { args: { nav: { prev: null, next: 'd2', go } } }
export const Last: Story = { args: { nav: { prev: 'd2', next: null, go } } }
