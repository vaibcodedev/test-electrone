import { SECRET_KINDS, type ImpactItem, type ImpactKind } from '@shared/domain/system'
import type { EntityType } from '@shared/entity-types'
import { plural } from './format'
import { shortTitle } from './short-title'

/**
 * The words of every delete confirmation (`trash.impact` → text): «У кошик», «Видалити назавжди», «Очистити кошик» say
 * the same things the same way. Only counts — never a title of a dependent record, a sum or a secret.
 */

type Forms = [string, string, string]

const KIND_WORDS: Record<ImpactKind, Forms> = {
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

/** A record of the type inside a sentence: «Видалити проєкт?» (acc), «разом із проєктом» (ins), «без проєкту» (gen). */
const RECORD_CASES: Record<EntityType, { acc: string; ins: string; gen: string }> = {
  idea: { acc: 'ідею', ins: 'ідеєю', gen: 'ідеї' },
  board: { acc: 'дошку', ins: 'дошкою', gen: 'дошки' },
  card: { acc: 'картку', ins: 'карткою', gen: 'картки' },
  claude: { acc: 'запис', ins: 'записом', gen: 'запису' },
  library: { acc: 'бібліотеку', ins: 'бібліотекою', gen: 'бібліотеки' },
  component: { acc: 'компонент', ins: 'компонентом', gen: 'компонента' },
  design: { acc: 'дизайн', ins: 'дизайном', gen: 'дизайну' },
  moodboard: { acc: 'добірку', ins: 'добіркою', gen: 'добірки' },
  snippet: { acc: 'сніпет', ins: 'сніпетом', gen: 'сніпета' },
  client: { acc: 'клієнта', ins: 'клієнтом', gen: 'клієнта' },
  project: { acc: 'проєкт', ins: 'проєктом', gen: 'проєкту' },
  checklist: { acc: 'чек-лист', ins: 'чек-листом', gen: 'чек-листа' },
  problem: { acc: 'проблему', ins: 'проблемою', gen: 'проблеми' },
  bookmark: { acc: 'закладку', ins: 'закладкою', gen: 'закладки' },
  word: { acc: 'слово', ins: 'словом', gen: 'слова' },
  event: { acc: 'подію', ins: 'подією', gen: 'події' },
  note: { acc: 'нотатку', ins: 'нотаткою', gen: 'нотатки' },
  proposal: { acc: 'відгук', ins: 'відгуком', gen: 'відгуку' },
  template: { acc: 'шаблон', ins: 'шаблоном', gen: 'шаблону' },
  case: { acc: 'кейс', ins: 'кейсом', gen: 'кейсу' },
  redflag: { acc: 'прапорець', ins: 'прапорцем', gen: 'прапорця' },
  application: { acc: 'вакансію', ins: 'вакансією', gen: 'вакансії' },
  company: { acc: 'компанію', ins: 'компанією', gen: 'компанії' },
  question: { acc: 'питання', ins: 'питанням', gen: 'питання' },
  debt: { acc: 'борг', ins: 'боргом', gen: 'боргу' },
  finplan: { acc: 'план', ins: 'планом', gen: 'плану' },
  devProject: { acc: 'проєкт', ins: 'проєктом', gen: 'проєкту' }
}

export const recordsCount = (n: number): string =>
  `${n} ${plural(n, ['запис', 'записи', 'записів'])}`

const counted = (i: ImpactItem): string => `${i.count} ${plural(i.count, KIND_WORDS[i.kind])}`

/** «3 доступи, 2 етапи оплати і 5 записів часу». */
function listOf(items: ImpactItem[]): string {
  const words = items.map(counted)
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} і ${words.at(-1)}`
}

/** «піде 1 доступ» / «підуть 2 доступи»: one subject whose number takes the singular, or several. */
const verb = (items: ImpactItem[], one: string, many: string): string =>
  items.length === 1 && plural(items[0].count, [one, many, many]) === one ? one : many

const along = (items: ImpactItem[]): ImpactItem[] => items.filter((i) => !i.detach)
const left = (items: ImpactItem[]): ImpactItem[] => items.filter((i) => i.detach)
const secret = (items: ImpactItem[]): boolean => items.some((i) => SECRET_KINDS.includes(i.kind))

/** «2 проєкти лишаться без клієнта.» */
function leftText(type: EntityType, items: ImpactItem[]): string {
  const rest = left(items)
  if (!rest.length) return ''
  return `${listOf(rest)} ${verb(rest, 'лишиться', 'лишаться')} без ${RECORD_CASES[type].gen}.`
}

/** «Видалити проєкт?» */
export function deleteTitle(type: EntityType): string {
  return `Видалити ${RECORD_CASES[type].acc}?`
}

/**
 * «У кошик»: what goes into the trash with the record (and comes back with it), what is lost for good once it leaves
 * the trash (passwords and keys), what stays without it. '' — nothing goes and nothing stays behind: no question.
 */
export function trashImpactText(type: EntityType, items: ImpactItem[]): string {
  const w = RECORD_CASES[type]
  const goes = along(items)
  const out: string[] = []
  if (goes.length) {
    out.push(
      `Разом із ${w.ins} у кошик ${verb(goes, 'піде', 'підуть')} ${listOf(goes)}. Відновите ${w.acc} — повернеться все.`
    )
    if (secret(goes))
      out.push('Через 30 днів у кошику доступи з паролями й ключами зникнуть назавжди.')
  }
  const stays = leftText(type, items)
  if (stays) out.push(stays)
  return out.join(' ')
}

/** «Видалити назавжди?» of one record in the trash. */
export function purgeImpactText(type: EntityType, title: string, items: ImpactItem[]): string {
  const out = [`«${shortTitle(title)}» буде видалено без можливості відновлення.`]
  const goes = along(items)
  if (goes.length) {
    out.push(
      `Разом із ${RECORD_CASES[type].ins} назавжди ${verb(goes, 'зникне', 'зникнуть')} ${listOf(goes)}.`
    )
    if (secret(goes)) out.push('Паролі й ключі відновити не вийде.')
  }
  const stays = leftText(type, items)
  if (stays) out.push(stays)
  return out.join(' ')
}

/** «Очистити кошик?»: how many records, and what goes along with all of them. */
export function emptyTrashText(total: number, items: ImpactItem[]): string {
  const out = [`${recordsCount(total)} буде видалено назавжди. Відновити не можна.`]
  const goes = along(items)
  if (goes.length) {
    out.push(`Разом із ними ${verb(goes, 'зникне', 'зникнуть')} ${listOf(goes)}.`)
    if (secret(goes)) out.push('Паролі й ключі відновити не вийде.')
  }
  return out.join(' ')
}
