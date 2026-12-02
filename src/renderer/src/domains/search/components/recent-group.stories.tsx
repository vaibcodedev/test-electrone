import type { Meta, StoryObj } from '@storybook/react-vite'
import { RECORDS } from '../search.fixtures'
import { PaletteFrame } from '../palette-frame'
import { RecentGroup } from './recent-group'

const meta = {
  title: 'Domains/Search/RecentGroup',
  component: RecentGroup,
  args: { recent: RECORDS, type: null, go: () => undefined },
  render: (args) => (
    <PaletteFrame>
      <RecentGroup {...args} />
    </PaletteFrame>
  )
} satisfies Meta<typeof RecentGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** A type prefix is typed: the heading names it. */
export const Filtered: Story = { args: { type: 'note', recent: RECORDS.slice(0, 1) } }
