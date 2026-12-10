import type { Meta, StoryObj } from '@storybook/react-vite'
import { SiteMark } from './site-mark'

const meta = {
  title: 'Mobile/SiteMark',
  component: SiteMark,
  args: { url: 'https://github.com/vercel/next.js', title: 'Next.js' }
} satisfies Meta<typeof SiteMark>

export default meta
type Story = StoryObj<typeof meta>

export const Medium: Story = {}

export const Small: Story = { args: { size: 'sm' } }
