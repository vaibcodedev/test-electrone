import type { Meta, StoryObj } from '@storybook/react-vite'
import { FavoriteFilter } from './favorite-filter'

const meta = {
  title: 'Common/Data/FavoriteFilter',
  component: FavoriteFilter,
  args: { type: 'idea', value: true, onChange: () => undefined }
} satisfies Meta<typeof FavoriteFilter>

export default meta
type Story = StoryObj<typeof meta>

/** On: always shown, so it can be switched off. */
export const On: Story = {}

/** Off and the section has no favourites (the mock API returns none): the chip is hidden, the story is empty. */
export const HiddenWithoutFavorites: Story = { args: { value: false } }
