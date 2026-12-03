import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NicheCombobox } from './niche-combobox'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/NicheCombobox',
  component: NicheCombobox,
  args: { value: 'E-commerce', onChange: () => undefined },
  decorators: [
    seeded([
      [
        ['proposals', 'niches'],
        ['E-commerce', 'SaaS', 'Лендінги', 'Мобільні застосунки']
      ]
    ]),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NicheCombobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState('')
  return <NicheCombobox value={value} onChange={setValue} />
}

export const Selected: Story = {}
export const Empty: Story = { args: { value: '' } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
