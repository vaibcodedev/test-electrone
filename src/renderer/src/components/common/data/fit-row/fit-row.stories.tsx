import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '@/components/ui/badge'
import { FIT_SHRINK, FitRow } from './'

const meta = {
  title: 'Common/Data/FitRow',
  component: FitRow,
  args: {
    children: (
      <>
        <Badge variant="destructive">Шукаю рішення</Badge>
        <Badge variant="outline" truncate className={FIT_SHRINK}>
          Дуже довгий контекст помилки, який не вміститься
        </Badge>
        <Badge variant="soft">electron</Badge>
        <Badge variant="soft">sqlite</Badge>
      </>
    )
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-60">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FitRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Narrow: Story = { args: { className: 'w-20' } }
