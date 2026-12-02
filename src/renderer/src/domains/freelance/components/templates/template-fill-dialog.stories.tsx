import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateFillDialog } from './template-fill-dialog'
import { TEMPLATE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Templates/TemplateFillDialog',
  component: TemplateFillDialog,
  args: {
    open: true,
    onOpenChange: () => undefined,
    heading: 'Скопіювати шаблон',
    title: TEMPLATE.title,
    body: TEMPLATE.body,
    submitLabel: 'Скопіювати текст',
    onSubmit: () => undefined
  }
} satisfies Meta<typeof TemplateFillDialog>

export default meta
type Story = StoryObj<typeof meta>

export const WithVariables: Story = {}
export const WithVersions: Story = {
  args: {
    versions: [
      { name: 'Українська', body: TEMPLATE.body },
      { name: 'English', body: 'Hi {name}! I saw you need a landing page for {company}.' }
    ]
  }
}
export const NoVariables: Story = { args: { body: 'Дякую за відповідь! Коли зручно обговорити?' } }
export const Closed: Story = { args: { open: false } }
