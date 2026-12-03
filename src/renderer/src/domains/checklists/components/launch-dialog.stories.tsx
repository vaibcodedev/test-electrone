import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { LaunchDialog } from './launch-dialog'

const PROJECTS = [
  { id: 'p1', title: 'Сайт для кав’ярні', clientName: 'Кав’ярня «Зерно»' },
  { id: 'p2', title: 'Внутрішня CRM', clientName: null }
]

const meta = {
  title: 'Domains/Checklists/LaunchDialog',
  component: LaunchDialog,
  args: {
    open: true,
    onOpenChange: () => undefined,
    template: { id: 'c1', title: 'Перед деплоєм' }
  },
  decorators: [seeded([[['projects', 'list', null], PROJECTS]])]
} satisfies Meta<typeof LaunchDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const LongTemplateName: Story = {
  args: {
    template: {
      id: 'c3',
      title:
        'Перевірка якості релізу мобільного застосунку на всіх підтримуваних пристроях і версіях ОС'
    }
  }
}
export const Closed: Story = { args: { open: false } }
