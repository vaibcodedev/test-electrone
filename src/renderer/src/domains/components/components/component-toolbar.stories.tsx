import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { DetailMode } from '@/components/common/record/detail-mode-model'
import { COMPONENT } from '../components.fixtures'
import { ComponentToolbar } from './component-toolbar'

const noop = (): void => undefined
const view: DetailMode = { editing: false, setEditing: noop }

const meta = {
  title: 'Domains/Components/ComponentToolbar',
  component: ComponentToolbar,
  args: {
    item: COMPONENT,
    mode: view,
    title: COMPONENT.title,
    onTitle: noop,
    layout: 'split',
    onLayout: noop,
    save: noop,
    onBack: noop,
    onDelete: noop
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ComponentToolbar>

export default meta
type Story = StoryObj<typeof meta>

export const Viewing: Story = {}
export const Editing: Story = {
  args: { mode: { ...view, editing: true, cancel: () => Promise.resolve(true) } }
}
export const CodeOnly: Story = { args: { layout: 'code' } }
export const LongTitle: Story = { args: { title: 'Дуже довга назва компонента. '.repeat(4) } }
