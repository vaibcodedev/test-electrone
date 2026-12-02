import type { Meta, StoryObj } from '@storybook/react-vite'
import { KindFilter } from './kind-filter'

const meta = {
  title: 'Domains/Bookmarks/KindFilter',
  component: KindFilter,
  args: {
    value: undefined,
    counts: { article: 12, video: 4, course: 2, docs: 9, repo: 3 },
    onChange: () => undefined
  }
} satisfies Meta<typeof KindFilter>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {}
export const Selected: Story = { args: { value: 'video' } }
export const NoCounts: Story = { args: { counts: {} } }
