/** Knowledge base and English. */

import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { base } from './base'

/* ───────────── Knowledge ───────────── */

export const claudeItems = sqliteTable(
  'claude_items',
  {
    ...base,
    kind: text().notNull(),
    title: text().notNull(),
    summary: text().notNull().default(''),
    content: text().notNull().default(''),
    url: text().notNull().default(''),
    works: integer({ mode: 'boolean' }).notNull().default(false),
    copyCount: integer().notNull().default(0)
  },
  (t) => [index('claude_kind_idx').on(t.kind)]
)

export const libraries = sqliteTable('libraries', {
  ...base,
  name: text().notNull(),
  purpose: text().notNull().default(''),
  notes: text().notNull().default(''),
  npmUrl: text().notNull().default(''),
  githubUrl: text().notNull().default(''),
  docsUrl: text().notNull().default(''),
  installCmd: text().notNull().default(''),
  status: text().notNull().default('want')
})

export const uiComponents = sqliteTable('ui_components', {
  ...base,
  title: text().notNull(),
  description: text().notNull().default(''),
  code: text().notNull().default(''),
  language: text().notNull().default('tsx'),
  sourceUrl: text().notNull().default(''),
  previewBg: text().notNull().default('light'),
  coverPath: text()
})

export const designs = sqliteTable('designs', {
  ...base,
  title: text().notNull().default(''),
  kind: text().notNull().default('site'),
  sourceUrl: text().notNull().default(''),
  notes: text().notNull().default(''),
  colors: text({ mode: 'json' }).$type<string[]>().notNull().default([]),
  imagePath: text(),
  imageWidth: integer(),
  imageHeight: integer(),
  /** File size in bytes (the tile says «JPG · 1440 × 900 · 412 КБ»); older rows are filled in at start. */
  imageBytes: integer()
})

export const moodboards = sqliteTable('moodboards', {
  ...base,
  title: text().notNull(),
  description: text().notNull().default(''),
  color: text()
})

export const moodboardItems = sqliteTable(
  'moodboard_items',
  {
    moodboardId: text()
      .notNull()
      .references(() => moodboards.id, { onDelete: 'cascade' }),
    designId: text()
      .notNull()
      .references(() => designs.id, { onDelete: 'cascade' }),
    position: real().notNull()
  },
  (t) => [primaryKey({ columns: [t.moodboardId, t.designId] })]
)

export const snippets = sqliteTable('snippets', {
  ...base,
  title: text().notNull(),
  description: text().notNull().default(''),
  code: text().notNull().default(''),
  language: text().notNull().default('typescript'),
  copyCount: integer().notNull().default(0)
})

export const problems = sqliteTable('problems', {
  ...base,
  title: text().notNull(),
  errorText: text().notNull().default(''),
  cause: text().notNull().default(''),
  solution: text().notNull().default(''),
  context: text().notNull().default(''),
  resolved: integer({ mode: 'boolean' }).notNull().default(true),
  projectId: text()
})

export const bookmarks = sqliteTable(
  'bookmarks',
  {
    ...base,
    title: text().notNull(),
    url: text().notNull().default(''),
    kind: text().notNull().default('article'),
    status: text().notNull().default('queue'),
    progress: integer().notNull().default(0),
    rating: integer().notNull().default(0),
    notes: text().notNull().default(''),
    finishedAt: integer(),
    /** What the site says about itself (og:description / meta description), editable. */
    description: text().notNull().default(''),
    /** og:site_name; null until the site was read. */
    siteName: text(),
    /** Favicon and preview picture downloaded into <data>/files (relative paths), never hotlinked. */
    faviconPath: text(),
    imagePath: text(),
    /** The picture was chosen by the person: reading the site again never replaces it. */
    imageCustom: integer({ mode: 'boolean' }).notNull().default(false),
    /** «У читанні»: status, progress and rating are tracked only for these; a plain link otherwise. */
    reading: integer({ mode: 'boolean' }).notNull().default(false),
    lastOpenedAt: integer(),
    /** When the site's data was last read (successfully or not). */
    metaFetchedAt: integer()
  },
  (t) => [index('bookmarks_status_idx').on(t.status)]
)

/* ───────────── English ───────────── */

export const words = sqliteTable(
  'words',
  {
    ...base,
    term: text().notNull(),
    translation: text().notNull().default(''),
    kind: text().notNull().default('word'),
    transcription: text().notNull().default(''),
    example: text().notNull().default(''),
    exampleTranslation: text().notNull().default(''),
    context: text().notNull().default(''),
    notes: text().notNull().default(''),
    ease: real().notNull().default(2.5),
    intervalDays: real().notNull().default(0),
    repetitions: integer().notNull().default(0),
    lapses: integer().notNull().default(0),
    dueAt: integer().notNull(),
    lastReviewedAt: integer()
  },
  (t) => [index('words_due_idx').on(t.dueAt)]
)

export const wordReviews = sqliteTable(
  'word_reviews',
  {
    id: text().primaryKey(),
    wordId: text()
      .notNull()
      .references(() => words.id, { onDelete: 'cascade' }),
    grade: integer().notNull(),
    reviewedAt: integer().notNull()
  },
  (t) => [index('word_reviews_at_idx').on(t.reviewedAt)]
)
