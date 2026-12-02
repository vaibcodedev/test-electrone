import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { Button } from '../button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '../empty'

const meta = { title: 'UI/Empty', component: Empty } satisfies Meta<typeof Empty>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (): ReactElement => (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox />
        </EmptyMedia>
        <EmptyTitle>Ідей ще немає</EmptyTitle>
        <EmptyDescription>Додайте першу — вона з’явиться тут.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="lime">Додати ідею</Button>
      </EmptyContent>
    </Empty>
  )
}
