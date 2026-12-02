import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TEMPLATE, TEMPLATE_EMPTY, TEMPLATE_HUGE } from '../checklists.fixtures'
import { TemplateCard } from './template-card'

const meta = {
  title: 'Domains/Checklists/TemplateCard',
  component: TemplateCard,
  args: { item: TEMPLATE, onLaunch: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TemplateCard>

export default meta
type Story = StoryObj<typeof meta>

export const Normal: Story = {}
export const NearlyEmpty: Story = { args: { item: TEMPLATE_EMPTY } }
export const Huge: Story = { args: { item: TEMPLATE_HUGE } }
