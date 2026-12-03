import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CompanyEditor } from './company-editor'
import { COMPANY } from '../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Jobs/Companies/CompanyEditor',
  component: CompanyEditor,
  args: { company: COMPANY, onClose: () => undefined },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="h-[680px] w-[640px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CompanyEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const NearlyEmpty: Story = {
  args: {
    company: {
      ...COMPANY,
      tags: [],
      website: '',
      reviewsUrl: '',
      stack: '',
      size: '',
      location: '',
      contacts: '',
      notes: '',
      rating: 0,
      applicationCount: 0,
      activeCount: 0
    }
  }
}
