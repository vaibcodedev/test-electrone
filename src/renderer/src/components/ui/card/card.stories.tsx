import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '../card'

const meta = { title: 'UI/Card', component: Card } satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (): ReactElement => (
    <Card className="w-96">
      <CardHeader>
        <CardTitle>Підсумки тижня</CardTitle>
        <CardDescription>Що зроблено за останні сім днів.</CardDescription>
        <CardAction>
          <Button variant="subtle" size="sm">
            Усі
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>Додано 4 ідеї та 2 нотатки.</CardContent>
      <CardFooter>
        <Button variant="lime">Переглянути</Button>
      </CardFooter>
    </Card>
  )
}
