import type { Meta, StoryObj } from '@storybook/react-vite'
import { HITS } from '../search.fixtures'
import { PaletteFrame } from '../palette-frame'
import { HitGroups } from './hit-groups'

const meta = {
  title: 'Domains/Search/HitGroups',
  component: HitGroups,
  args: { grouped: HITS, go: () => undefined },
  render: (args) => (
    <PaletteFrame>
      <HitGroups {...args} />
    </PaletteFrame>
  )
} satisfies Meta<typeof HitGroups>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const SingleGroup: Story = { args: { grouped: HITS.slice(0, 1) } }
