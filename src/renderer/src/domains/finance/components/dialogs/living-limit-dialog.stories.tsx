import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { LIMITS } from '../finance.fixtures'
import { LivingLimitDialog } from './living-limit-dialog'

const meta = {
  title: 'Domains/Finance/LivingLimitDialog',
  component: LivingLimitDialog,
  args: { open: true, onOpenChange: () => undefined },
  decorators: [seeded([[['finance', 'livingLimits', null], LIMITS]])]
} satisfies Meta<typeof LivingLimitDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Create: Story = {}
export const Edit: Story = { args: { limit: LIMITS[0] } }
