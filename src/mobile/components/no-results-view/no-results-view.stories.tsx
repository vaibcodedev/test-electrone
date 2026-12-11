import type { Meta, StoryObj } from '@storybook/react-vite'
import { NoResultsView } from './no-results-view'

const meta = {
  title: 'Mobile/NoResultsView',
  component: NoResultsView,
  args: { search: 'shopify', filtered: true, onReset: () => undefined }
} satisfies Meta<typeof NoResultsView>

export default meta
type Story = StoryObj<typeof meta>

export const SearchAndFilters: Story = {}

export const FiltersOnly: Story = { args: { search: '' } }
