import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListCard } from '../data/list-card'
import { CardEmptyText } from './card-empty-text'

const meta = {
  title: 'Common/Feedback/CardEmptyText',
  component: CardEmptyText,
  args: { children: 'Закріплені записи з’являться тут, щойно ви закріпите перший.' }
} satisfies Meta<typeof CardEmptyText>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const InsideCard: Story = {
  render: (args): ReactElement => (
    <div className="max-w-sm">
      <ListCard title="Закріплене">
        <CardEmptyText {...args} />
      </ListCard>
    </div>
  )
}
