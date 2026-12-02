import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { WikiMenuList } from './wiki-menu-list'

const meta = {
  title: 'Common/Editor/WikiMenuList',
  component: WikiMenuList,
  args: {
    query: '',
    onPick: () => undefined,
    onNothing: () => undefined,
    keysRef: { current: null },
    onActive: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80 rounded-2xl border bg-popover">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WikiMenuList>

export default meta
type Story = StoryObj<typeof meta>

/** The search comes from main (the mock API finds nothing), so the lists show their empty answers. */
export const NothingTyped: Story = {}
export const NothingFound: Story = { args: { query: 'кабінет' } }
