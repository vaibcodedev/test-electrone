import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChoiceChip } from './'

const options = [
  { value: 'idea', label: 'Задум' },
  { value: 'work', label: 'В роботі' },
  { value: 'done', label: 'Зроблено' }
]

const meta = {
  title: 'Common/Record/ChoiceChip',
  component: ChoiceChip,
  args: { label: 'Статус', value: 'work', options, onChange: () => undefined }
} satisfies Meta<typeof ChoiceChip>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** The «not set» value reads «+ Статус». */
export const Unset: Story = { args: { value: 'idea', empty: 'idea' } }
