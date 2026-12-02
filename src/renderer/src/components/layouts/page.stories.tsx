import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { Page, PageBody, PageHeader } from './page'

const meta = {
  title: 'Layouts/Page',
  component: Page,
  args: { children: null },
  decorators: [
    (Story): ReactElement => (
      <div className="panel flex h-120 w-3xl overflow-hidden">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Page>

export default meta
type Story = StoryObj<typeof meta>

function cards(count: number): ReactElement[] {
  return Array.from({ length: count }, (_, i) => (
    <Card key={i} className="p-4 text-body">
      Запис {i + 1}
    </Card>
  ))
}

const NEW = (
  <Button variant="lime">
    <Plus /> Додати
  </Button>
)

/** Header (title, subtitle, action) over a scrolling body. */
export const WithHeaderAndBody: Story = {
  render: (args): ReactElement => (
    <Page {...args}>
      <PageHeader title="Ідеї" subtitle="Усе, що варто обміркувати" actions={NEW} />
      <PageBody>
        <div className="grid gap-3 sm:grid-cols-2">{cards(10)}</div>
      </PageBody>
    </Page>
  )
}

/** An empty state as the body's only child is centred in the free height. */
export const EmptyBody: Story = {
  render: (args): ReactElement => (
    <Page {...args}>
      <PageHeader title="Закладки" subtitle="Нічого не збережено" actions={NEW} />
      <PageBody>
        <EmptyState title="Закладок ще немає" hint="Додайте першу, щоб вона з’явилась тут." />
      </PageBody>
    </Page>
  )
}

export const HeaderWithChildren: Story = {
  render: (args): ReactElement => (
    <Page {...args}>
      <PageHeader title="Фінанси" actions={NEW}>
        <div className="text-body text-muted-foreground">
          Місце для вкладок і фільтрів під заголовком
        </div>
      </PageHeader>
    </Page>
  )
}
