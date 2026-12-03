import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { MANY_TAGS, MONSTER_TEXT, MONSTER_TITLE } from '@/lib/storybook/sample-data'
import { NOTE, NOTE_EMPTY } from '../notes.fixtures'
import { noteMenu } from '../model/menu'
import { NoteTile } from './note-tile'

const noop = (): void => undefined
const MONSTER = { ...NOTE, title: MONSTER_TITLE, body: MONSTER_TEXT, tags: MANY_TAGS }

const meta = {
  title: 'Domains/Notes/NoteTile',
  component: NoteTile,
  args: {
    note: NOTE,
    active: false,
    onOpen: noop,
    menu: bindMenu(noteMenu, NOTE, { onOpen: noop })
  },
  decorators: [
    // One grid column (the page's grid starts at 248 px).
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NoteTile>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
/** Title only: says «Тексту ще немає», the same height as the others. */
export const Minimal: Story = { args: { note: NOTE_EMPTY } }
/** 200-character title without spaces, 50 000 characters of text, 12 tags. */
export const Extreme: Story = { args: { note: MONSTER } }
/** A checklist whose first heading repeats the title: «Готово 1 з 3» and the open items, no repeated name. */
export const Checklist: Story = {
  args: {
    note: {
      ...NOTE,
      title: 'Чекліст: створення сайту',
      body: '# Чекліст: створення сайту\n\n- [x] Визначити мету\n- [ ] Вибрати домен\n- [ ] Дизайн'
    }
  }
}
export const Selected: Story = { args: { active: true } }
export const Skeleton: Story = {
  render: (): ReactElement => <RecordCardSkeleton density="compact" className={TEXT_TILE.card} />
}
