/**
 * New records from the phone outside Фінанси, each through its module's create (validation, search, revisions,
 * links — as on the computer). The operation's `type` is dropped before the call; ids it names are checked first.
 */
import type { BillingType } from '@shared/domain/crm/billing'
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { fields, type Applied, type ApplyContext } from './types'

export const CLIENT_GONE = 'Клієнта не знайдено — можливо, його видалено на комп’ютері'
export const PLATFORM_GONE = 'Платформу не знайдено — можливо, її видалено на комп’ютері'
export const BOOKMARK_EXISTS = 'Уже є в Закладках — другу не створено'

const RATE_MAX = 100_000
const PRICE_MAX = 100_000_000

const made = (
  type: Applied['ref']['type'],
  id: string,
  message: string | null = null
): Applied => ({
  ref: { type, id },
  message
})

async function platform(ctx: ApplyContext, id: string | null | undefined): Promise<void> {
  if (id && !(await ctx.api.platforms.get(id))) throw new UserError(PLATFORM_GONE)
}

export async function createClient(
  ctx: ApplyContext,
  op: PhoneOpOf<'client.create'>
): Promise<Applied> {
  await platform(ctx, op.platformId)
  return made('client', (await ctx.api.clients.create(fields(op))).id)
}

/** The rate or the price from one amount, the way the desktop dialog fills a client's usual terms in. */
function amounts(billing: BillingType, amount: number): { rate: number; fixedPrice: number } {
  if (billing === 'hourly') return { rate: amount, fixedPrice: 0 }
  if (billing === 'none') return { rate: 0, fixedPrice: 0 }
  return { rate: 0, fixedPrice: amount }
}

/** Left-out terms come from the client (ProjectDialog → withClientDefaults), otherwise the desktop's defaults. */
export async function createProject(
  ctx: ApplyContext,
  op: PhoneOpOf<'project.create'>
): Promise<Applied> {
  const { billing, amount, currency, platformId, ...rest } = fields(op)
  const client = rest.clientId ? await ctx.api.clients.get(rest.clientId) : null
  if (rest.clientId && !client) throw new UserError(CLIENT_GONE)
  const b = billing ?? client?.defaultBilling ?? 'fixed'
  let value = amount
  if (value === undefined && client && b === client.defaultBilling) {
    const usual = client.defaultRate
    value = usual <= (b === 'hourly' ? RATE_MAX : PRICE_MAX) ? usual : 0
  }
  const platformOf = platformId !== undefined ? platformId : (client?.platformId ?? null)
  await platform(ctx, platformOf)
  const p = await ctx.api.projects.create({
    ...rest,
    billing: b,
    ...amounts(b, value ?? 0),
    currency: currency ?? client?.currency ?? 'USD',
    platformId: platformOf
  })
  return made('project', p.id)
}

export async function createTemplate(
  ctx: ApplyContext,
  op: PhoneOpOf<'template.create'>
): Promise<Applied> {
  return made('template', (await ctx.api.templates.create(fields(op))).id)
}

export async function createIdea(
  ctx: ApplyContext,
  op: PhoneOpOf<'idea.create'>
): Promise<Applied> {
  return made('idea', (await ctx.api.ideas.create(fields(op))).id)
}

export async function createNote(
  ctx: ApplyContext,
  op: PhoneOpOf<'note.create'>
): Promise<Applied> {
  return made('note', (await ctx.api.notes.create(fields(op))).id)
}

export async function createClaude(
  ctx: ApplyContext,
  op: PhoneOpOf<'claude.create'>
): Promise<Applied> {
  return made('claude', (await ctx.api.claude.create(fields(op))).id)
}

export async function createLibrary(
  ctx: ApplyContext,
  op: PhoneOpOf<'library.create'>
): Promise<Applied> {
  return made('library', (await ctx.api.libraries.create(fields(op))).id)
}

/** As from the browser extension: the same page again is not a second bookmark; the site is read by Vault itself. */
export async function createBookmark(
  ctx: ApplyContext,
  op: PhoneOpOf<'bookmark.create'>
): Promise<Applied> {
  const { bookmark, existing } = await ctx.api.bookmarks.createFromUrl(fields(op))
  return made('bookmark', bookmark.id, existing ? BOOKMARK_EXISTS : null)
}

export async function createWord(
  ctx: ApplyContext,
  op: PhoneOpOf<'word.create'>
): Promise<Applied> {
  return made('word', (await ctx.api.english.create(fields(op))).id)
}

export async function createQuestion(
  ctx: ApplyContext,
  op: PhoneOpOf<'question.create'>
): Promise<Applied> {
  return made('question', (await ctx.api.jobs.createQuestion(fields(op))).id)
}
