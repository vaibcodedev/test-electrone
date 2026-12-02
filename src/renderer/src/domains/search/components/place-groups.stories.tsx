import type { Meta, StoryObj } from '@storybook/react-vite'
import { ACTIONS, NAV } from '../search.fixtures'
import { PaletteFrame } from '../palette-frame'
import { PlaceGroups } from './place-groups'

const meta = {
  title: 'Domains/Search/PlaceGroups',
  component: PlaceGroups,
  args: { navMatches: NAV, actionMatches: ACTIONS, query: '', go: () => undefined },
  render: (args) => (
    <PaletteFrame>
      <PlaceGroups {...args} />
    </PaletteFrame>
  )
} satisfies Meta<typeof PlaceGroups>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing typed: sections show their Alt N hints. */
export const Default: Story = {}
export const Typed: Story = { args: { query: 'на' } }
export const OnlyActions: Story = { args: { navMatches: [] } }
