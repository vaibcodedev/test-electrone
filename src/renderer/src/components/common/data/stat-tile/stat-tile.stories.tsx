import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoneyLines, MoneyValue } from '../money-value'
import { StatCell, StatTile, StatTileRow } from './'

const meta = {
  title: 'Common/Data/StatTile',
  component: StatTile,
  args: { label: 'Активних відгуків', value: '24', hint: '+3 за тиждень' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StatTile>

export default meta
type Story = StoryObj<typeof meta>

export const Surface: Story = {}

/** One `ink` or `lime` tile per row at most: it is the row's accent. */
export const Tones: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-col gap-3">
      <StatTile {...args} tone="ink" />
      <StatTile {...args} tone="lime" />
    </div>
  )
}

/** A phrase instead of a zero; the hint is hidden. */
export const Empty: Story = { args: { empty: 'Оплат цього місяця ще немає' } }

export const WithMoney: Story = {
  args: {
    label: 'Дохід за місяць',
    value: <MoneyLines value={{ USD: 4200, UAH: 55_300_000 }} compact emptyLabel="ще немає" />,
    hint: undefined
  }
}

/**
 * The low summary row over a list: one line each — label (with a warning badge), one figure, one hint (the other
 * currencies, never added up). Long label, figure and hint end with «…».
 */
export const Compact: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      <StatTile
        size="compact"
        tone="ink"
        label="Оплачено в грудні"
        value={<MoneyValue amount={100_000_000} currency="USD" />}
        hint="+ 150 EUR"
      />
      <StatTile
        size="compact"
        label="Чекаємо оплати"
        badge={{ text: '2 прострочені', short: '2' }}
        value={<MoneyValue amount={1860} currency="USD" />}
        hint="+ 2 200 EUR · 900 GBP · 12 000 PLN"
      />
      {/* Narrower than 17.5rem: the badge stays beside the label, short («⚠ 2»); the hint line stays whole. */}
      <StatTile
        size="compact"
        className="w-56"
        label="Чекаємо оплати"
        badge={{ text: '2 прострочені', short: '2' }}
        value={<MoneyValue amount={1860} currency="USD" />}
        hint="+ 8 400 EUR і ще 2"
      />
      <StatTile size="compact" label="Час за місяць" value="" empty="Ще не відстежено" />
    </div>
  )
}

const ROW = (
  <>
    <StatTile
      size="compact"
      tone="ink"
      label="Я винен"
      value={<MoneyValue amount={100_000_000} currency="USD" />}
      hint="+ 3 500 EUR і ще 2"
    />
    <StatTile
      size="compact"
      label="Чекаємо оплати"
      badge={{ text: '14 прострочено', short: '14' }}
      value={<MoneyValue amount={19_750} currency="USD" />}
      hint="+ 8 400 EUR"
    />
    <StatTile size="compact" label="Час за місяць" value="" empty="Ще не відстежено" />
  </>
)

/** A row of compact tiles (StatTileRow): a grid by the row's own width. */
export const Row: Story = {
  render: (): ReactElement => (
    <StatTileRow className="@sm:grid-cols-2 @3xl:grid-cols-3">{ROW}</StatTileRow>
  )
}

/** The same row narrower than 24rem (960 with the AI chat): low «label — figure» lines, the hint for a screen reader. */
export const NarrowRow: Story = {
  render: (): ReactElement => (
    <div className="w-80">
      <StatTileRow className="@sm:grid-cols-2 @3xl:grid-cols-3">{ROW}</StatTileRow>
    </div>
  )
}

export const LongLabel: Story = {
  args: { label: 'Дуже довга назва показника, що не вміщається в один рядок плитки' }
}

/** Small «label + number» cell inside a record; the explanation is a tooltip. */
export const Cell: Story = {
  render: (): ReactElement => (
    <StatCell label="Повторів" value="12" hint="Скільки разів слово показано" />
  )
}
