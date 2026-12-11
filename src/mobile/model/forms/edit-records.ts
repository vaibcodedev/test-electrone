/** «Редагувати» in the record sections, checklist templates and Клієнти й проєкти: the adding forms with the record. */
import { KIND_LABEL as BOOKMARK_KIND } from '@/domains/bookmarks/model/labels'
import { BOOKMARK_KINDS } from '@shared/domain/bookmarks'
import { checklistItemInputSchema } from '@shared/domain/checklists'
import { BILLING_LABEL } from '@shared/domain/crm'
import { checklistCreate, client, project } from './clients'
import { byVersion, editOf, inList } from './edit'
import { CURRENCY_OPTIONS, optionsOf } from './options'
import { bookmark, claude, idea, library, note, question, template, word } from './records'
import type { FieldSpec, FormContext, FormSpec } from './types'

const S = (ctx: FormContext): FormContext['snapshot']['sections'] => ctx.snapshot.sections

const ideaOf = inList((ctx: FormContext) => S(ctx).ideas)

export const ideaEdit = editOf({
  op: 'idea.update',
  title: 'Редагувати ідею',
  from: idea,
  find: ideaOf,
  seen: byVersion
})

const noteOf = inList((ctx: FormContext) => S(ctx).notes)

export const noteEdit = editOf({
  op: 'note.update',
  title: 'Редагувати нотатку',
  from: note,
  find: noteOf,
  seen: byVersion
})

const claudeOf = inList((ctx: FormContext) => S(ctx).claude)

export const claudeEdit = editOf({
  op: 'claude.update',
  title: 'Редагувати запис',
  from: claude,
  find: claudeOf,
  seen: byVersion
})

const libraryOf = inList((ctx: FormContext) => S(ctx).libraries)

export const libraryEdit = editOf({
  op: 'library.update',
  title: 'Редагувати бібліотеку',
  from: library,
  find: libraryOf,
  seen: byVersion
})

const bookmarkOf = inList((ctx: FormContext) => S(ctx).bookmarks)

/** A bookmark: its name, link, kind and notes (what Vault read from the site stays). */
export const bookmarkEdit = editOf({
  op: 'bookmark.update',
  title: 'Редагувати закладку',
  from: bookmark,
  find: bookmarkOf,
  seen: byVersion,
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    {
      name: 'url',
      label: 'Посилання',
      kind: 'text',
      type: 'url',
      placeholder: 'https://…',
      required: () => true
    },
    {
      name: 'kind',
      label: 'Вид',
      kind: 'choice',
      options: BOOKMARK_KINDS.map((k) => ({ value: k, label: BOOKMARK_KIND[k] })),
      folded: true
    },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ]
})

const wordOf = inList((ctx: FormContext) => S(ctx).english)

export const wordEdit = editOf({
  op: 'word.update',
  title: 'Редагувати слово',
  from: word,
  find: wordOf,
  seen: byVersion
})

const questionOf = inList((ctx: FormContext) => S(ctx).questions)

export const questionEdit = editOf({
  op: 'question.update',
  title: 'Редагувати питання',
  from: question,
  find: questionOf,
  seen: byVersion
})

const templateOf = inList((ctx: FormContext) => S(ctx).templates)

/** The template's text is its first version (the others change on the computer). */
export const templateEdit = editOf({
  op: 'template.update',
  title: 'Редагувати шаблон',
  from: template,
  find: templateOf,
  seen: byVersion,
  values: (t) => ({ body: t.versions[0]?.body ?? '' })
})

const clientOf = inList((ctx: FormContext) => S(ctx).clients?.clients)

export const clientEdit = editOf({
  op: 'client.update',
  title: 'Редагувати клієнта',
  from: client,
  find: clientOf,
  seen: byVersion
})

const NO_PLATFORM = 'Без платформи'

/** A project's terms as they are (no «Як у клієнта»: the project has its own). */
const projectFields = (ctx: FormContext): FieldSpec[] =>
  project.fields(ctx).map((f): FieldSpec => {
    if (f.name === 'billing' && f.kind === 'choice')
      return { ...f, options: optionsOf(BILLING_LABEL), none: undefined, hint: undefined }
    if (f.name === 'currency' && f.kind === 'choice')
      return { ...f, options: CURRENCY_OPTIONS, none: undefined }
    if (f.name === 'platformId' && f.kind === 'choice')
      return { ...f, none: NO_PLATFORM, nullable: true }
    return f
  })

const projectOf = inList((ctx: FormContext) => S(ctx).clients?.projects)

export const projectEdit = editOf({
  op: 'project.update',
  title: 'Редагувати проєкт',
  from: project,
  find: projectOf,
  seen: byVersion,
  fields: projectFields,
  values: (p) => ({
    amount: p.billing === 'hourly' ? p.rate : p.fixedPrice,
    platformId: p.platformId ?? null
  })
})

const ITEM = 'item:'
const ITEM_MAX = checklistItemInputSchema.shape.text.maxLength ?? 1000

type Checklist = NonNullable<FormContext['snapshot']['sections']['checklists']>[number]

const checklistOf = inList((ctx: FormContext) => S(ctx).checklists)

/** A template's name, description and each item's text (the items' order and sections change on the computer). */
export const checklistEdit: FormSpec = editOf<Checklist>({
  op: 'checklist.update',
  title: 'Редагувати шаблон чек-листа',
  from: checklistCreate,
  find: checklistOf,
  seen: byVersion,
  cannot: (c) =>
    c.kind !== 'template'
      ? 'Змінити з телефона можна лише шаблон чек-листа.'
      : c.items.some((i) => !i.id)
        ? 'Копія з комп’ютера застаріла — оновіть Vault, щоб змінювати пункти з телефона.'
        : null,
  subtitle: () => 'Порядок і розділи пунктів змінюються на комп’ютері.',
  fields: (ctx) => [
    { name: 'title', label: 'Назва', kind: 'text' },
    { name: 'description', label: 'Опис', kind: 'area', folded: true },
    ...(checklistOf(ctx)?.items ?? []).map((item, i): FieldSpec => ({
      name: `${ITEM}${item.id}`,
      label: item.section ? `${i + 1}. ${item.section}` : `Пункт ${i + 1}`,
      kind: 'text',
      max: ITEM_MAX,
      required: () => true
    }))
  ],
  values: (c) => Object.fromEntries(c.items.map((i) => [`${ITEM}${i.id}`, i.text])),
  toOp: (out) => {
    const items: { id: string; text: unknown }[] = []
    const rest: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(out))
      if (k.startsWith(ITEM)) items.push({ id: k.slice(ITEM.length), text: v })
      else rest[k] = v
    return items.length ? { ...rest, items } : rest
  }
})
