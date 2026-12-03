import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { TagOptionName } from './tag-option-name'

const meta = {
  title: 'Common/Record/TagOptionName',
  component: TagOptionName,
  args: { tag: { name: 'Фронтенд', color: PALETTE[0] } },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-48 items-center gap-2 text-body">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TagOptionName>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const NoColor: Story = { args: { tag: { name: 'Без кольору', color: null } } }
export const LongName: Story = {
  args: { tag: { name: 'Дуже довга назва мітки у списку вибору', color: PALETTE[4] } }
}
