import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CompanyCombobox } from './company-combobox'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Jobs/CompanyCombobox',
  component: CompanyCombobox,
  args: {
    value: { companyId: null, companyName: '' },
    onChange: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CompanyCombobox>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState({
    companyId: 'co1' as string | null,
    companyName: 'Northwind Studio'
  })
  return <CompanyCombobox value={value} onChange={setValue} />
}

export const Empty: Story = {}
export const WithCompany: Story = { render: (): ReactElement => <Demo /> }
export const OnlyCards: Story = { args: { allowText: false, showLink: false } }
export const ViewMode: Story = {
  args: { value: { companyId: 'co1', companyName: 'Northwind Studio' } },
  decorators: [inRecord(false)]
}
