import type { Meta, StoryObj } from '@storybook/react-vite'
import { FileSearch } from 'lucide-react'
import { NoResults } from './no-results'

const meta = {
  title: 'Common/Feedback/NoResults',
  component: NoResults,
  args: { onReset: () => undefined }
} satisfies Meta<typeof NoResults>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** The hint is built from the conditions that are really active. */
export const WithHint: Story = {
  args: { hint: 'За запитом «react» зі стадією «В роботі» записів немає.' }
}

export const CustomIcon: Story = { args: { icon: FileSearch } }
