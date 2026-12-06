import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PageGrid } from '@/components/layouts/page-grid'
import { EMPTY_SNAPSHOT, SNAPSHOT } from '../../review.fixtures'
import { MoneyCard } from './'

const meta = {
  title: 'Domains/Review/MoneyCard',
  component: MoneyCard,
  args: { money: SNAPSHOT.money },
  decorators: [
    (Story): ReactElement => (
      <PageGrid className="w-4xl">
        <Story />
      </PageGrid>
    )
  ]
} satisfies Meta<typeof MoneyCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithRepaid: Story = { args: { money: { ...SNAPSHOT.money, repaid: { UAH: 5000 } } } }
export const Empty: Story = { args: { money: EMPTY_SNAPSHOT.money } }
