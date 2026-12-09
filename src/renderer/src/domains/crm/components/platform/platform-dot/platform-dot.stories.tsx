import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { PlatformDot } from './'

/** The colour dot before a platform's name (badges, rows, the client's line). */
const meta = {
  title: 'Domains/Crm/Platform/PlatformDot',
  component: PlatformDot,
  args: { color: PALETTE[0] }
} satisfies Meta<typeof PlatformDot>

export default meta
type Story = StoryObj<typeof meta>

export const Coloured: Story = {}
/** No colour of its own, or the platform was deleted. */
export const Grey: Story = { args: { color: null } }
