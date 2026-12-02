import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useDesignFilters } from '../../hooks/use-design-filters'
import { COLORS } from '../designs.fixtures'
import { GalleryFilters } from './gallery-filters'

function Connected({ palette }: { palette: string[] }): ReactElement {
  const filters = useDesignFilters()
  return <GalleryFilters filters={filters} palette={palette} />
}

const meta = {
  title: 'Domains/Designs/GalleryFilters',
  component: Connected,
  args: { palette: COLORS }
} satisfies Meta<typeof Connected>

export default meta
type Story = StoryObj<typeof meta>

export const WithPalette: Story = {}
/** No colours in the gallery yet: the colour filter hides itself. */
export const NoPalette: Story = { args: { palette: [] } }
