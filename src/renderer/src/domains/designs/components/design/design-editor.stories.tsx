import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DESIGN, DESIGN_BARE, DESIGN_HUGE, DESIGN_VIDEO } from '../designs.fixtures'
import { DesignEditor } from './design-editor'

const go = (): void => undefined

const meta = {
  title: 'Domains/Designs/DesignEditor',
  component: DesignEditor,
  args: { design: DESIGN, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-190 w-225 overflow-hidden rounded-3xl bg-card ring-1 ring-border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DesignEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Normal: Story = {}
export const WithNavigation: Story = { args: { nav: { prev: 'd0', next: 'd2', go } } }
export const Video: Story = { args: { design: DESIGN_VIDEO } }
export const NearlyEmpty: Story = { args: { design: DESIGN_BARE } }
export const Huge: Story = { args: { design: DESIGN_HUGE } }
