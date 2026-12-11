import type { Meta, StoryObj } from '@storybook/react-vite'
import { RELEASE_NOTES } from '@shared/domain/whats-new'
import { ReleaseNotes } from './'

const meta = {
  title: 'Domains/Guide/ReleaseNotes',
  component: ReleaseNotes,
  args: { releases: RELEASE_NOTES }
} satisfies Meta<typeof ReleaseNotes>

export default meta
type Story = StoryObj<typeof meta>

export const Latest: Story = {}
