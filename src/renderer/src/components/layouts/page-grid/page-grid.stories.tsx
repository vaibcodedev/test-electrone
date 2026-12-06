import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageGrid, gridRow, gridTile } from './'

const meta = {
  title: 'Layouts/PageGrid',
  component: PageGrid,
  args: { children: null }
} satisfies Meta<typeof PageGrid>

export default meta
type Story = StoryObj<typeof meta>

function Tile({ title, className }: { title: string; className: string }): ReactElement {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-caption text-muted-foreground">{className}</CardContent>
    </Card>
  )
}

function Rows(): ReactElement {
  const [today, agenda] = gridRow([7, 5])
  const [quick, timer, english] = gridRow([6, 3, 3])
  const [pinned, recent, activity] = gridRow([4, 4, 4])
  return (
    <PageGrid>
      <Tile title="Сьогодні" className={today} />
      <Tile title="Найближчі 3 дні" className={agenda} />
      <Tile title="Швидкі дії" className={quick} />
      <Tile title="Час" className={timer} />
      <Tile title="Слово дня" className={english} />
      <Tile title="Закріплено" className={pinned} />
      <Tile title="Нещодавно" className={recent} />
      <Tile title="Зроблено" className={activity} />
      {['Ціль 1', 'Ціль 2', 'Ціль 3', 'Ціль 4'].map((t) => (
        <Tile key={t} title={t} className={gridTile(4)} />
      ))}
    </PageGrid>
  )
}

/** A wide page: the widths the page asked for. */
export const Wide: Story = {
  render: (): ReactElement => (
    <div className="w-6xl">
      <Rows />
    </div>
  )
}

/** The middle step (the AI chat open, a 1100px window): at most two tiles a row. */
export const Middle: Story = {
  render: (): ReactElement => (
    <div className="w-3xl">
      <Rows />
    </div>
  )
}

/** A narrow page (960px window with the chat): one column. */
export const Narrow: Story = {
  render: (): ReactElement => (
    <div className="w-80">
      <Rows />
    </div>
  )
}
