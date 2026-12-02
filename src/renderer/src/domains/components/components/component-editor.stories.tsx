import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { COMPONENT, COMPONENT_EMPTY } from '../components.fixtures'
import { ComponentEditor } from './component-editor'

const meta = {
  title: 'Domains/Components/ComponentEditor',
  component: ComponentEditor,
  args: { item: COMPONENT },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-170">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ComponentEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoCode: Story = { args: { item: COMPONENT_EMPTY } }
