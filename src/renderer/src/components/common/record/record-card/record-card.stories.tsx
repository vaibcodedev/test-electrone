import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Copy, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconAction } from '@/components/common/actions/icon-action'
import { bindMenu, defineRecordMenu, RecordMenuHost } from '@/components/common/record-menu'
import type { RecordCardAccent, RecordCardLayout } from './record-card-model'
import { RecordCard } from './record-card'
import { RecordCardSkeleton } from './record-card-skeleton'
import { SortableRecordCardOverlay } from './sortable-record-card'

const menu = bindMenu(
  defineRecordMenu<{ title: string }>({ title: (r) => r.title, useGroups: () => ({}) }),
  { title: 'Запис' }
)
const LONG =
  'Дуже довга назва запису, що не вміщується ні в один, ні в два рядки картки й обрізається трикрапкою наприкінці'
const LAYOUTS: RecordCardLayout[] = ['stack', 'compact', 'row', 'media']
const ACCENTS: RecordCardAccent[] = ['paper', 'ink', 'lime']

interface Sample {
  title: string
  desc?: string
  badges?: string[]
  progress?: [number, number]
  overdue?: boolean
  /** An icon action of its own before «⋯» (copy, open, edit-only pencil). */
  action?: boolean
}
const FILLED: Sample = {
  title: 'Редизайн кабінету',
  desc: 'Нова навігація, темна тема й таблиця оплат',
  badges: ['дизайн', 'клієнт'],
  progress: [3, 5]
}
const STATES: [string, Sample, { archived?: boolean; selected?: boolean }?][] = [
  ['Заповнена', FILLED],
  ['Лише назва', { title: 'Нова дошка' }],
  [
    'Довгий текст і багато міток',
    { ...FILLED, title: LONG, desc: LONG, badges: ['a', 'b', 'c', 'd', 'e', 'f'] }
  ],
  ['Прострочено', { ...FILLED, overdue: true }],
  ['Дія в куті', { ...FILLED, action: true }],
  ['Архів', FILLED, { archived: true }],
  ['Вибрана', FILLED, { selected: true }]
]

function renderSample(
  s: Sample,
  layout: RecordCardLayout,
  accent: RecordCardAccent,
  extra = {}
): ReactElement {
  return (
    <RecordCard layout={layout} accent={accent} menu={menu} {...extra}>
      {layout !== 'stack' && layout !== 'compact' && (
        <RecordCard.Media>
          {layout === 'media' ? (
            <RecordCard.Frame aspect="4/3" className="bg-foreground/10" />
          ) : (
            <span className="grid size-10 place-items-center rounded-xl bg-foreground/7">
              <FileText className="size-4" />
            </span>
          )}
        </RecordCard.Media>
      )}
      <RecordCard.Title onOpen={() => undefined}>{s.title}</RecordCard.Title>
      <RecordCard.Menu>
        {s.action && (
          <IconAction label="Скопіювати">
            <Copy />
          </IconAction>
        )}
      </RecordCard.Menu>
      <RecordCard.Description>{s.desc}</RecordCard.Description>
      <RecordCard.Badges>
        {s.overdue && <Badge variant="destructive">2 прострочено</Badge>}
        {s.badges?.map((b) => (
          <Badge key={b}>{b}</Badge>
        ))}
      </RecordCard.Badges>
      {s.progress && <RecordCard.Progress value={s.progress[0]} total={s.progress[1]} />}
      <RecordCard.Meta className="justify-between">
        <span>{s.progress ? `Готово ${s.progress[0]} з ${s.progress[1]}` : 'щойно'}</span>
        <Button variant="subtle" size="xs">
          Дія
        </Button>
      </RecordCard.Meta>
    </RecordCard>
  )
}

const meta = {
  title: 'Common/Record/RecordCard',
  decorators: [
    (Story): ReactElement => (
      <>
        <Story />
        <RecordMenuHost />
      </>
    )
  ]
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** Layouts (columns) × states (rows): every card of a row has the same height. */
export const Matrix: Story = {
  render: (): ReactElement => (
    <div className="grid grid-cols-4 gap-3">
      {STATES.flatMap(([name, s, extra]) =>
        LAYOUTS.map((l) => (
          <div key={`${name}-${l}`} className="flex flex-col gap-1">
            <span className="text-meta text-muted-foreground">{`${name} · ${l}`}</span>
            {renderSample(s, l, extra?.selected ? 'ink' : 'paper', extra)}
          </div>
        ))
      )}
      {LAYOUTS.map((l) => (
        <RecordCardSkeleton key={l} layout={l} className="min-h-40" />
      ))}
    </div>
  )
}

/**
 * Surfaces: paper, ink (the record open beside the list), lime (one per screen), nested (a compact card in a
 * kanban column's surface), and the copy being dragged.
 */
export const Accents: Story = {
  render: (): ReactElement => (
    <div className="grid w-[72rem] grid-cols-5 items-start gap-3">
      {ACCENTS.map((a) => (
        <div key={a}>{renderSample(FILLED, 'stack', a)}</div>
      ))}
      <div className="rounded-3xl bg-surface p-2.5">
        <RecordCard density="compact" accent="nested" menu={menu}>
          <RecordCard.Title onOpen={() => undefined} className="text-body">
            {FILLED.title}
          </RecordCard.Title>
          <RecordCard.Menu onHover />
          <RecordCard.Description>{FILLED.desc}</RecordCard.Description>
          <RecordCard.Badges>
            {FILLED.badges?.map((b) => (
              <Badge key={b}>{b}</Badge>
            ))}
          </RecordCard.Badges>
        </RecordCard>
      </div>
      <SortableRecordCardOverlay>
        {renderSample(FILLED, 'stack', 'paper')}
      </SortableRecordCardOverlay>
    </div>
  )
}
