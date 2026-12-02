import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { COMPONENT, COMPONENT_EMPTY, COMPONENT_LONG } from '../components.fixtures'
import { componentMenu } from '../model/menu'
import { ComponentTile } from './component-tile'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Components/ComponentTile',
  component: ComponentTile,
  args: {
    item: COMPONENT,
    onOpen: noop,
    menu: bindMenu(componentMenu, COMPONENT, { onOpen: noop })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ComponentTile>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoCode: Story = { args: { item: COMPONENT_EMPTY } }
export const LongText: Story = { args: { item: COMPONENT_LONG } }
