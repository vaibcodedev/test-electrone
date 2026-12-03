import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SituationCombobox } from './situation-combobox'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/Templates/SituationCombobox',
  component: SituationCombobox,
  args: { value: 'proposal', onChange: () => undefined },
  decorators: [
    seeded([[['templates', 'situations'], ['Запит відгуку після проєкту']]]),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SituationCombobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState('follow_up')
  return <SituationCombobox value={value} onChange={setValue} />
}

export const Builtin: Story = {}
export const Own: Story = { args: { value: 'Запит відгуку після проєкту' } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
