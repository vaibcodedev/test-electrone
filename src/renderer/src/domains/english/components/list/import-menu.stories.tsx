import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ImportMenu } from './import-menu'

const meta = {
  title: 'Domains/English/ImportMenu',
  component: ImportMenu,
  args: { onPick: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-40">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ImportMenu>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
