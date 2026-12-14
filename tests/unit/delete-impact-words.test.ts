/** The counted words of the delete confirmations: every kind in the right form for 1, 2, 5, 11, 21, 22, 25. */
import { describe, expect, it } from 'vitest'
import { IMPACT_KINDS, type ImpactKind } from '@shared/domain/system'
import { emptyTrashText, purgeImpactText, trashImpactText } from '@/lib/format/delete-impact'

const FORMS: Record<ImpactKind, [string, string, string]> = {
  credential: ['доступ', 'доступи', 'доступів'],
  payment: ['етап оплати', 'етапи оплати', 'етапів оплати'],
  debtEntry: ['запис історії', 'записи історії', 'записів історії'],
  contribution: ['внесок', 'внески', 'внесків'],
  card: ['картка', 'картки', 'карток'],
  stage: ['етап', 'етапи', 'етапів'],
  event: ['подія календаря', 'події календаря', 'подій календаря'],
  time: ['запис часу', 'записи часу', 'записів часу'],
  file: ['файл', 'файли', 'файлів'],
  project: ['проєкт', 'проєкти', 'проєктів'],
  board: ['дошка', 'дошки', 'дошок'],
  application: ['вакансія', 'вакансії', 'вакансій'],
  question: ['питання', 'питання', 'питань'],
  plan: ['план погашення', 'плани погашення', 'планів погашення']
}

/** count → index of the form (Ukrainian: 1, 21, 31 / 2–4, 22–24 / 0, 5–20, 25–30). */
const CASES: [number, 0 | 1 | 2][] = [
  [1, 0],
  [2, 1],
  [4, 1],
  [5, 2],
  [11, 2],
  [12, 2],
  [14, 2],
  [21, 0],
  [22, 1],
  [25, 2],
  [101, 0],
  [111, 2]
]

describe('every kind in every form', () => {
  it('has a table row for each kind the app can count', () => {
    expect([...IMPACT_KINDS].sort()).toEqual(Object.keys(FORMS).sort())
  })

  for (const kind of IMPACT_KINDS) {
    it(`«${kind}»: ${FORMS[kind][0]} / ${FORMS[kind][1]} / ${FORMS[kind][2]}`, () => {
      for (const [count, form] of CASES) {
        const text = emptyTrashText(3, [{ kind, count }])
        expect(text).toContain(`${count} ${FORMS[kind][form]}`)
      }
    })
  }
})

describe('the verb follows the number', () => {
  it('one subject in the singular: «піде 21 картка», plural otherwise', () => {
    expect(trashImpactText('board', [{ kind: 'card', count: 21 }])).toContain('піде 21 картка')
    expect(trashImpactText('board', [{ kind: 'card', count: 22 }])).toContain('підуть 22 картки')
    expect(trashImpactText('board', [{ kind: 'card', count: 111 }])).toContain('підуть 111 карток')
  })

  it('«лишиться» for a single record, «лишаться» for several', () => {
    const one = trashImpactText('client', [{ kind: 'project', count: 1, detach: true }])
    expect(one).toBe('1 проєкт лишиться без клієнта.')
    const many = trashImpactText('client', [{ kind: 'project', count: 5, detach: true }])
    expect(many).toBe('5 проєктів лишаться без клієнта.')
  })

  it('two kinds in one sentence use the plural verb and «і» before the last', () => {
    const text = purgeImpactText('board', 'Спринт', [
      { kind: 'card', count: 1 },
      { kind: 'file', count: 1 }
    ])
    expect(text).toContain('зникнуть 1 картка і 1 файл')
  })

  it('a long title is shortened in the confirmation', () => {
    const text = purgeImpactText('note', 'я'.repeat(300), [])
    expect(text.length).toBeLessThan(200)
    expect(text.startsWith('«')).toBe(true)
  })
})

describe('what stays behind is not a loss', () => {
  it('«Очистити кошик» wording has no «лишаться» part', () => {
    expect(emptyTrashText(2, [{ kind: 'project', count: 3, detach: true }])).not.toContain(
      'лишаться'
    )
  })

  it('the secret warning only for accesses', () => {
    expect(emptyTrashText(1, [{ kind: 'file', count: 1 }])).not.toContain('Паролі')
    expect(emptyTrashText(1, [{ kind: 'credential', count: 1 }])).toContain('Паролі')
  })
})
