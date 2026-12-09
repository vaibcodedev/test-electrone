import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { useUi } from '@/stores/ui-store'
import { MOODBOARDS_COLLAPSE_KEY } from '../../../hooks/use-moodboards'
import { MOODBOARDS } from '../../designs.fixtures'
import { MoodboardStrip } from './'

/** The row as the person left it (the fold is remembered in the UI store; collapsed until unfolded). */
const folded =
  (collapsed: boolean): (() => void) =>
  (): void =>
    useUi.getState().setCollapsed(MOODBOARDS_COLLAPSE_KEY, collapsed)

const meta = {
  title: 'Domains/Designs/MoodboardStrip',
  component: MoodboardStrip,
  args: { galleryEmpty: false }
} satisfies Meta<typeof MoodboardStrip>

export default meta
type Story = StoryObj<typeof meta>

const BOARDS = seeded([
  [['moodboards', 'list', { limit: 12 }], MOODBOARDS],
  [['moodboards', 'count', null], MOODBOARDS.length]
])

/** By default: one line — «Добірки N», «Усі добірки», «Нова добірка»; the designs start right under it. */
export const Collapsed: Story = {
  decorators: [BOARDS],
  beforeEach: folded(true)
}
export const WithBoards: Story = {
  decorators: [BOARDS],
  beforeEach: folded(false)
}
export const ManyBoards: Story = {
  decorators: [
    seeded([
      [
        ['moodboards', 'list', { limit: 12 }],
        Array.from({ length: 12 }, (_, i) => ({ ...MOODBOARDS[i % 3], id: `m${i}` }))
      ],
      [['moodboards', 'count', null], 30]
    ])
  ],
  beforeEach: folded(false)
}
export const NoBoards: Story = {
  decorators: [
    seeded([
      [['moodboards', 'list', { limit: 12 }], []],
      [['moodboards', 'count', null], 0]
    ])
  ]
}
/** Neither boards nor designs: the row hides, the gallery's own empty state speaks. */
export const HiddenWhenEverythingIsEmpty: Story = {
  args: { galleryEmpty: true },
  decorators: NoBoards.decorators
}
