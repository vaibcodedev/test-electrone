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
  // A tile with two weeks of data draws its graph; when no tile of «Робота» has them, one quiet note says so.
  const tile = win.getByText('Нових ідей', { exact: true }).locator('..')
  await expect(
    tile
      .getByRole('img', { name: /^Нових ідей: .* за 8 тижнів$/ })
      .or(win.getByText('Динаміка з’явиться, коли за кілька тижнів набереться більше даних.'))
  ).toBeVisible()
})
