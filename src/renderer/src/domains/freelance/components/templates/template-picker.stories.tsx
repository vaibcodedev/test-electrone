import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplatePicker } from './template-picker'
import { PROPOSAL, TEMPLATE } from '../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

const KEY = ['templates', 'list', { situation: 'proposal', purpose: 'freelance' }] as const

const meta = {
  title: 'Domains/Freelance/Templates/TemplatePicker',
  component: TemplatePicker,
  args: { proposal: PROPOSAL, patch: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TemplatePicker>

export default meta
type Story = StoryObj<typeof meta>

export const NoTemplates: Story = {}
export const WithTemplates: Story = {
  decorators: [
    seeded([[KEY, [TEMPLATE, { ...TEMPLATE, id: 'tp3', title: 'Відгук: SaaS-панель' }]]])
  ]
}
export const Selected: Story = {
  args: { proposal: { ...PROPOSAL, templateId: 'tp1' } },
  decorators: [seeded([[KEY, [TEMPLATE]]])]
}
