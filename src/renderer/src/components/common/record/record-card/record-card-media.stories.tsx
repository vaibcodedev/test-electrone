import type { ReactElement, ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AlertTriangle, FolderOpen, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { defineRecordMenu, RecordMenuHost } from '@/components/common/record-menu'
import { RecordCard } from './record-card'
import { RecordCardSkeleton } from './record-card-skeleton'
import type { FrameAspect } from './record-card-media-model'

const menu = {
  def: defineRecordMenu<{ title: string }>({ title: (r) => r.title, useGroups: () => ({}) }),
  record: { title: 'Запис' }
}
const LONG =
  'Дуже довга назва запису, що не вміщується ні в один, ні в два рядки плитки й обрізається трикрапкою наприкінці'
/** Files of the app's data folder don't load in the catalogue: a painted «screenshot» stands for a picture. */
const SHOT = (
  <div className="size-full bg-[linear-gradient(160deg,var(--lime)_0_22%,var(--ink)_22%_100%)]" />
)

interface Sample {
  name: string
  picture?: ReactNode
  title?: string
  meta?: string
  aspect?: FrameAspect
  actions?: boolean
  badge?: boolean
  selected?: boolean
}
const SAMPLES: Sample[] = [
  { name: 'Заповнена, 4/3', picture: SHOT, actions: true },
  { name: 'Дії на картинці (видно при наведенні)', picture: SHOT, actions: true, aspect: '16/10' },
  { name: 'Бейдж на картинці', picture: SHOT, badge: true, aspect: '16/10' },
  { name: 'Файлу немає', picture: <RecordCard.Image path="files/gone.png" /> },
  { name: 'Без картинки', picture: <RecordCard.Image path={null} />, meta: '' },
  { name: 'Довгий текст', picture: SHOT, title: LONG, meta: LONG, aspect: 'video' },
  { name: 'Вибрана', picture: SHOT, selected: true }
]

function MediaSample({ s }: { s: Sample }): ReactElement {
  return (
    <RecordCard
      layout="media"
      density="compact"
      menu={menu}
      accent={s.selected ? 'ink' : 'paper'}
      selected={s.selected}
    >
      <RecordCard.Media>
        <RecordCard.Frame aspect={s.aspect ?? '4/3'}>{s.picture}</RecordCard.Frame>
      </RecordCard.Media>
      <RecordCard.Title onOpen={() => undefined}>{s.title ?? 'Лендінг кав’ярні'}</RecordCard.Title>
      {s.actions ? (
        <RecordCard.Overlay reveal={!s.name.startsWith('Дії')}>
          <RecordCard.OverlayAction label="Показати в папці">
            <FolderOpen />
          </RecordCard.OverlayAction>
          <RecordCard.OverlayAction label="У кошик" className="hover:text-destructive">
            <Trash2 />
          </RecordCard.OverlayAction>
          <RecordCard.OverlayMenu />
        </RecordCard.Overlay>
      ) : (
        <RecordCard.Menu />
      )}
      {s.badge && (
        <RecordCard.Overlay side="start">
          <Badge variant="soft" className="bg-card text-card-foreground shadow-sm" title="Опис">
            <AlertTriangle className="text-destructive" /> Помилка в коді
          </Badge>
        </RecordCard.Overlay>
      )}
      <RecordCard.Meta>
        <span className="truncate">{s.meta ?? 'Сайт · PNG · 1440 × 900'}</span>
      </RecordCard.Meta>
    </RecordCard>
  )
}

const meta = {
  title: 'Common/Record/RecordCard/Media',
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

/** `layout="media"`: frame 24 → 6 → 18, overlay at the corner, placeholder for a missing file, skeleton. */
export const Matrix: Story = {
  render: (): ReactElement => (
    <div className="grid w-[64rem] grid-cols-4 gap-3">
      {SAMPLES.map((s) => (
        <div key={s.name} className="flex flex-col gap-1">
          <span className="text-meta text-muted-foreground">{s.name}</span>
          <MediaSample s={s} />
        </div>
      ))}
      <div className="flex flex-col gap-1">
        <span className="text-meta text-muted-foreground">Завантаження</span>
        <RecordCardSkeleton layout="media" density="compact" className="min-h-56" />
      </div>
    </div>
  )
}
