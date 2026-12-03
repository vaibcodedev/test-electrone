import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateDetail } from './template-detail'
import { TEMPLATE, TEMPLATE_TALK } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/Templates/TemplateDetail',
  component: TemplateDetail,
  args: { t: TEMPLATE, onClose: () => undefined },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="h-[640px] w-[640px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TemplateDetail>

export default meta
type Story = StoryObj<typeof meta>

export const WithVersions: Story = {}
export const SingleVersion: Story = { args: { t: { ...TEMPLATE, versions: [] } } }
export const SmallTalk: Story = { args: { t: TEMPLATE_TALK } }
