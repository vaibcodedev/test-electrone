import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CompanyApplications } from './company-applications'

const meta = {
  title: 'Domains/Jobs/Companies/CompanyApplications',
  component: CompanyApplications,
  args: { companyId: 'co1' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CompanyApplications>

export default meta
type Story = StoryObj<typeof meta>

/** The mock bridge returns no vacancies: the empty state of the section. */
export const Empty: Story = {}
