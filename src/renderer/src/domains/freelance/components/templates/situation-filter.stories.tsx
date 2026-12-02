import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SituationFilter } from './situation-filter'

const OPTIONS = [
  { value: 'proposal', count: 12 },
  { value: 'follow_up', count: 4 },
  { value: 'small_talk', count: 2 },
  { value: 'Запит відгуку після проєкту', count: 1 }
]

const meta = {
  title: 'Domains/Freelance/Templates/SituationFilter',
  component: SituationFilter,
  args: { value: undefined, options: OPTIONS, onChange: () => undefined }
} satisfies Meta<typeof SituationFilter>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<string | undefined>('follow_up')
  return <SituationFilter value={value} options={OPTIONS} onChange={setValue} />
}

export const All: Story = {}
export const Chosen: Story = { args: { value: 'proposal' } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
