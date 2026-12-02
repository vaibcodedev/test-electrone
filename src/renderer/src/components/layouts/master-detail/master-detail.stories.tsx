import type { ReactElement } from 'react'
import { useEffect } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useSearchParams } from 'react-router'
import { Card } from '@/components/ui/card'
import { MasterDetail } from './master-detail'

const meta = {
  title: 'Layouts/MasterDetail',
  component: MasterDetail,
  args: { list: null, detail: null }
} satisfies Meta<typeof MasterDetail>

export default meta
type Story = StoryObj<typeof meta>

const ROWS = ['Редизайн кабінету', 'Темна тема', 'Експорт у PDF', 'Нотатки зустрічі']

const list = (
  <div className="flex h-full flex-col gap-2 p-4">
    {ROWS.map((r) => (
      <Card key={r} className="p-3 text-body">
        {r}
      </Card>
    ))}
  </div>
)

const detail = (
  <Card className="h-full p-6">
    <h2 className="font-display text-title">Редизайн кабінету</h2>
    <p className="mt-3 text-body text-muted-foreground">
      Панель запису відкривається поруч зі списком.
    </p>
  </Card>
)

/** The pane is shown while the URL carries ?open=<id>; the story sets it. */
function Demo({ opened }: { opened: boolean }): ReactElement {
  const [, setParams] = useSearchParams()
  useEffect(() => setParams(opened ? { open: 'i1' } : {}, { replace: true }), [opened, setParams])
  return (
    <div className="panel h-96 w-4xl overflow-hidden">
      <MasterDetail list={list} detail={opened ? detail : null} />
    </div>
  )
}

/** Nothing open: the list takes the full width. */
export const ListOnly: Story = { render: (): ReactElement => <Demo opened={false} /> }
/** A record open: the draggable divider appears, the list keeps 34% by default. */
export const WithDetail: Story = { render: (): ReactElement => <Demo opened /> }
