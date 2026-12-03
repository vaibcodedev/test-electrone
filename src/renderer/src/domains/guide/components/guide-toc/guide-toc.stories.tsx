import type { Meta, StoryObj } from '@storybook/react-vite'
import { SECTIONS } from '../../guide.fixtures'
import { GuideToc } from './'

const meta = {
  title: 'Domains/Guide/GuideToc',
  component: GuideToc,
  args: { sections: SECTIONS, active: 'notes', onJump: () => undefined }
} satisfies Meta<typeof GuideToc>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const FirstActive: Story = { args: { active: 'start' } }
