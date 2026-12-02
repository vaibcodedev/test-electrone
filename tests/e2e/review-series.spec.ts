import { expect, test, uid } from './fixtures'

/** «Підсумки тижня»: mini-graphs of the last weeks next to the work metrics. */

test('weekly series is numbers per week and the tiles show a trend or a quiet note', async ({
  vault
}) => {
  const { win, rpc, go } = vault
  const tag = uid()
  await rpc('ideas.create', { title: `Серія ${tag}` })
  const data = await rpc('review.series', { weeks: 8 })
  expect(data.weeks).toHaveLength(8)
  for (const key of ['cardsDone', 'checksDone', 'minutes', 'ideas', 'notes'])
    expect(data.series[key]).toHaveLength(8)
  expect(data.series.ideas.at(-1)).toBeGreaterThanOrEqual(1)

  await go('/review')
  const tile = win.getByText('Нових ідей', { exact: true }).locator('..')
  await expect(
    tile.getByRole('img', { name: /^Нових ідей: .* за 8 тижнів$/ }).or(tile.getByText('Мало даних'))
  ).toBeVisible()
})
