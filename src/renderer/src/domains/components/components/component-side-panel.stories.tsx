import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { COMPONENT, COMPONENT_EMPTY } from '../components.fixtures'
import { ComponentSidePanel } from './component-side-panel'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Components/ComponentSidePanel',
  component: ComponentSidePanel,
  args: { item: COMPONENT, save: noop },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-140">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ComponentSidePanel>

export default meta
type Story = StoryObj<typeof meta>

const viewing = [
  (Story: () => ReactElement): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: noop }}>
      <Story />
    </RecordMode>
  )
]

export const Editing: Story = {}
export const Viewing: Story = { decorators: viewing }
export const ViewingEmpty: Story = { args: { item: COMPONENT_EMPTY }, decorators: viewing }
