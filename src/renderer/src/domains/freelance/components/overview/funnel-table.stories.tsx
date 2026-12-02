import type { Meta, StoryObj } from '@storybook/react-vite'
import { FunnelTable } from './funnel-table'
import { FUNNEL_ROW, FUNNEL_ROWS } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Overview/FunnelTable',
  component: FunnelTable,
  args: {
    rows: FUNNEL_ROWS,
    totals: { ...FUNNEL_ROW, key: 'all', label: 'Усього', sent: 60, replied: 15, hired: 4 },
    showCredits: true,
    paysCredits: (id: string) => id === 'pl1',
    onOpen: () => undefined
  }
} satisfies Meta<typeof FunnelTable>

export default meta
type Story = StoryObj<typeof meta>

export const WithCredits: Story = {}
export const WithoutCredits: Story = { args: { showCredits: false } }
export const SinglePlatform: Story = { args: { rows: [FUNNEL_ROW], totals: undefined } }
export const Empty: Story = { args: { rows: [], totals: undefined } }
