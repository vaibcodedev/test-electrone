import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FIT_SHRINK } from '@/components/common/data/fit-row'
import { RecordCard } from '@/components/common/record/record-card'
import { Badge } from '@/components/ui/badge'
import { TextTileFooter } from './'

const meta = {
  title: 'Common/Record/TextTileFooter',
  component: TextTileFooter,
  args: { time: '8 днів тому', children: <Badge variant="outline">Промт</Badge> },
  decorators: [
    (Story): ReactElement => (
      <RecordCard className="w-62" density="compact">
        <RecordCard.Title>Запис</RecordCard.Title>
        <Story />
      </RecordCard>
    )
  ]
} satisfies Meta<typeof TextTileFooter>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Crowded: Story = {
  args: {
    children: (
      <>
        <Badge variant="destructive">Шукаю рішення</Badge>
        <Badge variant="outline" truncate className={FIT_SHRINK}>
          Дуже довгий контекст помилки, який не вміститься
        </Badge>
        <Badge variant="soft">electron</Badge>
      </>
    )
  }
}
