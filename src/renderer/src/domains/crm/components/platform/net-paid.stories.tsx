import type { Meta, StoryObj } from '@storybook/react-vite'
import { NetPaid } from './net-paid'
import { PROJECT } from '../crm.fixtures'

const meta = {
  title: 'Domains/Crm/Platform/NetPaid',
  component: NetPaid,
  args: { project: PROJECT }
} satisfies Meta<typeof NetPaid>

export default meta
type Story = StoryObj<typeof meta>

export const WithFee: Story = {}
export const NoFee: Story = { args: { project: { ...PROJECT, effectiveFeePercent: 0 } } }
/** Nothing paid yet: the component draws nothing. */
export const NothingPaid: Story = { args: { project: { ...PROJECT, netPaidAmount: 0 } } }
