import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RECORD_PAGE } from './record-page-layout'

const meta = { title: 'Layouts/RecordPageLayout' } satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function Layout(): ReactElement {
  return (
    <div className={RECORD_PAGE.container}>
      <div className={RECORD_PAGE.row}>
        <div className={RECORD_PAGE.body}>
          <h2 className="font-display text-title">Клієнт «Нова пошта»</h2>
          <p className="mt-3 max-w-prose text-body text-muted-foreground">
            Тіло сторінки записа. Від 56 rem воно стоїть поруч із колонкою, у вужчому контейнері
            колонка падає під нього в одну прокрутку.
          </p>
        </div>
        <div className={RECORD_PAGE.aside}>
          <p className="text-caption text-muted-foreground">
            Колонка: контакти, зв’язки, файли, мітки
          </p>
        </div>
      </div>
    </div>
  )
}

/** The page is measured, not the window: drag the frame narrower and the aside goes under the body. */
export const Wide: Story = {
  render: (): ReactElement => (
    <div className="panel h-96 w-4xl overflow-hidden">
      <Layout />
    </div>
  )
}
export const Narrow: Story = {
  render: (): ReactElement => (
    <div className="panel h-96 w-lg overflow-hidden">
      <Layout />
    </div>
  )
}
