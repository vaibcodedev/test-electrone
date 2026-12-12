/**
 * Changes from the phone outside Фінанси, each through its module's update (validation, search, revisions — as on the
 * computer), after edit-guard.ts: the version the phone saw, hidden links kept. Only the fields the person changed
 * arrive; ids they name are checked first, as when adding.
 */
import { checklistItemPatchSchema, checklistPatchSchema } from '@shared/domain/checklists'
import type { BillingType } from '@shared/domain/crm/billing'
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { editPatch } from '@shared/domain/phone/ops-edit'
import { UserError } from '../../../core/util'
import { CLIENT_GONE, PLATFORM_GONE } from './apply-records'
import { guardTexts, NOTHING_CHANGED, sameVersion } from './edit-guard'
import type { Applied, ApplyContext, RecordRef } from './types'

export const NOT_TEMPLATE = 'Змінювати з телефона можна лише шаблон чек-листа, не запуск'
export const ITEM_NOT_IN = 'Такого пункту в шаблоні вже немає — оновіть копію на телефоні'

const done = (type: RecordRef['type'], id: string): Applied => ({
  ref: { type, id },
  message: null
})

/** What an edit changes, typed as the module's patch takes it. */
const patchOf = <T extends { type: string }>(op: T): Partial<Omit<T, 'type' | 'id'>> =>
  editPatch(op) as Partial<Omit<T, 'type' | 'id'>>

/** The common way: the version check, the texts, the module's update. */
async function edit<P extends object>(
  ctx: ApplyContext,
  op: { id: string; baseUpdatedAt: number },
  patch: P,
  get: (id: string) => Promise<({ updatedAt: number } & object) | null>,
  update: (args: { id: string; patch: P }) => Promise<unknown>
): Promise<void> {
  const current = sameVersion(await get(op.id), op.baseUpdatedAt)
  await update({ id: op.id, patch: await guardTexts(ctx, patch, current) })
}

async function platform(ctx: ApplyContext, id: string | null | undefined): Promise<void> {
  if (id && !(await ctx.api.platforms.get(id))) throw new UserError(PLATFORM_GONE)
}

export async function editTemplate(
  ctx: ApplyContext,
  op: PhoneOpOf<'template.update'>
): Promise<Applied> {
  const t = ctx.api.templates
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => t.get(id),
    (x) => t.update(x)
  )
  return done('template', op.id)
}

export async function editClient(
  ctx: ApplyContext,
  op: PhoneOpOf<'client.update'>
): Promise<Applied> {
  await platform(ctx, op.platformId)
  const c = ctx.api.clients
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => c.get(id),
    (x) => c.update(x)
  )
  return done('client', op.id)
}

/** `amount` goes where the billing keeps it: the rate (hourly) or the price (fixed, retainer). */
function amounts(billing: BillingType, amount: number): { rate: number } | { fixedPrice: number } {
  return billing === 'hourly' ? { rate: amount } : { fixedPrice: amount }
}

export async function editProject(
  ctx: ApplyContext,
  op: PhoneOpOf<'project.update'>
): Promise<Applied> {
  const { amount, ...rest } = patchOf(op)
  const p = ctx.api.projects
  const current = sameVersion(await p.get(op.id), op.baseUpdatedAt)
  if (rest.clientId && !(await ctx.api.clients.get(rest.clientId))) throw new UserError(CLIENT_GONE)
  await platform(ctx, rest.platformId)
  const billing = rest.billing ?? current.billing
  const patch =
    amount === undefined || billing === 'none' ? rest : { ...rest, ...amounts(billing, amount) }
  await p.update({ id: op.id, patch: await guardTexts(ctx, patch, current) })
  return done('project', op.id)
}

export async function editIdea(ctx: ApplyContext, op: PhoneOpOf<'idea.update'>): Promise<Applied> {
  const a = ctx.api.ideas
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.get(id),
    (x) => a.update(x)
  )
  return done('idea', op.id)
}

export async function editNote(ctx: ApplyContext, op: PhoneOpOf<'note.update'>): Promise<Applied> {
  const a = ctx.api.notes
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.get(id),
    (x) => a.update(x)
  )
  return done('note', op.id)
}

export async function editClaude(
  ctx: ApplyContext,
  op: PhoneOpOf<'claude.update'>
): Promise<Applied> {
  const a = ctx.api.claude
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.get(id),
    (x) => a.update(x)
  )
  return done('claude', op.id)
}

export async function editLibrary(
  ctx: ApplyContext,
  op: PhoneOpOf<'library.update'>
): Promise<Applied> {
  const a = ctx.api.libraries
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.get(id),
    (x) => a.update(x)
  )
  return done('library', op.id)
}

export async function editBookmark(
  ctx: ApplyContext,
  op: PhoneOpOf<'bookmark.update'>
): Promise<Applied> {
  const a = ctx.api.bookmarks
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.get(id),
    (x) => a.update(x)
  )
  return done('bookmark', op.id)
}

export async function editWord(ctx: ApplyContext, op: PhoneOpOf<'word.update'>): Promise<Applied> {
  const a = ctx.api.english
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.get(id),
    (x) => a.update(x)
  )
  return done('word', op.id)
}

export async function editQuestion(
  ctx: ApplyContext,
  op: PhoneOpOf<'question.update'>
): Promise<Applied> {
  const a = ctx.api.jobs
  await edit(
    ctx,
    op,
    patchOf(op),
    (id) => a.question(id),
    (x) => a.updateQuestion(x)
  )
  return done('question', op.id)
}

/**
 * A template's name and description, and the texts of the items named (each must still be in it). Two updates, so all
 * of it is checked first (the modules' own schemas): a refusal never leaves half of the change applied.
 */
export async function editChecklist(
  ctx: ApplyContext,
  op: PhoneOpOf<'checklist.update'>
): Promise<Applied> {
  const a = ctx.api.checklists
  const current = sameVersion(await a.get(op.id), op.baseUpdatedAt)
  if (current.kind !== 'template') throw new UserError(NOT_TEMPLATE)
  const { items = [], ...fields } = patchOf(op)
  const texts: { id: string; text: string }[] = []
  for (const it of items) {
    const was = current.items.find((i) => i.id === it.id)
    if (!was) throw new UserError(ITEM_NOT_IN)
    if (was.text === it.text) continue
    const { text } = await guardTexts(ctx, { text: it.text }, was)
    texts.push({ id: it.id, text })
  }
  const patch = Object.keys(fields).length ? await guardTexts(ctx, fields, current) : null
  if (!patch && !texts.length) throw new UserError(NOTHING_CHANGED)
  if (patch) checklistPatchSchema.parse(patch)
  for (const t of texts) checklistItemPatchSchema.parse({ text: t.text })
  if (patch) await a.update({ id: op.id, patch })
  for (const t of texts) await a.updateItem({ id: t.id, patch: { text: t.text } })
  return done('checklist', op.id)
}
