import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DEFAULT_PLAN_SETTINGS } from '@shared/domain/plans'
import { DEBT_CARD, DEBT_INSTALLMENT } from '../../../debts/components/debts.fixtures'
import { PlanDialog } from './plan-dialog'

const meta = {
  title: 'Domains/Finance/Plans/PlanDialog',
  component: PlanDialog,
  args: { open: true, onOpenChange: () => undefined, onCreated: () => undefined },
  decorators: [
    seeded([
      [['plans', 'assumptions', null], DEFAULT_PLAN_SETTINGS],
      [
        ['debts', 'list', { direction: 'owe' }],
        [DEBT_CARD, DEBT_INSTALLMENT]
      ]
    ])
  ]
} satisfies Meta<typeof PlanDialog>

export default meta
type Story = StoryObj<typeof meta>

export const New: Story = {}
