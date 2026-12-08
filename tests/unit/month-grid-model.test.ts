/** A month cell's chip: in a narrow cell the title goes without the kind it starts with. */
import { describe, expect, it } from 'vitest'
import { withoutKind } from '@/components/common/data/month-grid/month-grid-model'

describe('withoutKind', () => {
  it('drops a short kind before a colon', () => {
    expect(withoutKind('Подія: Демо клієнту')).toBe('Демо клієнту')
    expect(withoutKind('Дедлайн: Сайт студії')).toBe('Сайт студії')
    expect(withoutKind('Платіж: Хостинг')).toBe('Хостинг')
  })

  it('keeps a title without one, or one that is all kind', () => {
    expect(withoutKind('Демо о 15:00')).toBe('Демо о 15:00')
    expect(withoutKind('Дуже довга назва події без двокрапки: ні')).toBe(
      'Дуже довга назва події без двокрапки: ні'
    )
    expect(withoutKind('Подія: ')).toBe('Подія: ')
  })
})
