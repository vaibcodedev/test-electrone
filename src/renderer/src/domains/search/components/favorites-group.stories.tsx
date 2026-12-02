import type { Meta, StoryObj } from '@storybook/react-vite'
import { RECORDS } from '../search.fixtures'
import { PaletteFrame } from '../palette-frame'
import { FavoritesGroup } from './favorites-group'

const meta = {
  title: 'Domains/Search/FavoritesGroup',
  component: FavoritesGroup,
  args: { favs: RECORDS, go: () => undefined },
  render: (args) => (
    <PaletteFrame>
      <FavoritesGroup {...args} />
    </PaletteFrame>
  )
} satisfies Meta<typeof FavoritesGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
