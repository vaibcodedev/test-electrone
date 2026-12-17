import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircleCheck } from 'lucide-react'
import { Toggle } from '@/components/ui/toggle'
import { PropChip } from '../prop-chip'
import { PropertyRow } from './'

const meta = {
  title: 'Common/Record/PropertyRow',
  component: PropertyRow,
  args: {
    children: (
      <>
        <Toggle size="sm" variant="status" pressed>
          <CircleCheck /> Вирішено
        </Toggle>
        <PropChip label="Де" value="CSS, мобільні" onSave={() => undefined} />
        <PropChip label="Проєкт" value="" onSave={() => undefined} />
      </>
    )
  }
} satisfies Meta<typeof PropertyRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
