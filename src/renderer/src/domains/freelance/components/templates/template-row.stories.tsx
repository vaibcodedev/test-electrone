import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateRow } from './template-row'
import { TEMPLATE, TEMPLATE_TALK } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Templates/TemplateRow',
  component: TemplateRow,
  args: { t: TEMPLATE, active: false, showSituation: true },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96 rounded-2xl bg-card p-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TemplateRow>

export default meta
type Story = StoryObj<typeof meta>

export const Inactive: Story = {}
export const Active: Story = {
  args: { active: true },
  decorators: [
    (Story): ReactElement => (
      <div className="rounded-2xl bg-ink p-3 text-ink-foreground">
        <Story />
      </div>
    )
  ]
}
export const WithoutSituation: Story = { args: { showSituation: false } }
export const SmallTalk: Story = { args: { t: TEMPLATE_TALK } }
export const Unused: Story = { args: { t: { ...TEMPLATE, usedIn: 0, copyCount: 0, versions: [] } } }
export const LongTitle: Story = {
  args: { t: { ...TEMPLATE, title: 'Відповідь на запитання про терміни '.repeat(4) } }
}
