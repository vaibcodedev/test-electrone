import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListItem } from '../../data/list-item'
import { MissingText } from './'

const meta = {
  title: 'Common/Feedback/MissingText',
  component: MissingText,
  args: { children: 'Опису ще немає' }
} satisfies Meta<typeof MissingText>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** In list rows: next to a row with a real description, normal and open (ink). */
export const InRows: Story = {
  render: (args): ReactElement => (
    <div className="flex max-w-sm flex-col gap-2">
      {[false, true].map((active) => (
        <div key={String(active)} className="flex flex-col gap-2">
          <ListItem active={active} onClick={() => undefined}>
            <div className="truncate text-body font-medium">З описом</div>
            <div
              className={`mt-1 line-clamp-2 text-caption ${active ? 'text-ink-muted' : 'text-muted-foreground'}`}
            >
              Короткий опис запису в одну-дві стрічки.
            </div>
          </ListItem>
          <ListItem active={active} onClick={() => undefined}>
            <div className="truncate text-body font-medium">Без опису</div>
            <div className="mt-1 line-clamp-2 text-caption">
              <MissingText {...args} onInk={active} />
            </div>
          </ListItem>
        </div>
      ))}
    </div>
  )
}
