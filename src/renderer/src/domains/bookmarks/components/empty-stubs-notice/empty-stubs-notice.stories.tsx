import type { Meta, StoryObj } from '@storybook/react-vite'
import { EmptyStubsNotice } from './'

const meta = {
  title: 'Domains/Bookmarks/EmptyStubsNotice',
  component: EmptyStubsNotice
} satisfies Meta<typeof EmptyStubsNotice>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
