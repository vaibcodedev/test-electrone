/** Freelance. */

import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { TemplateVersion } from '../../../shared/domain/freelance'
import { base } from './base'

/* ───────────── Freelance ───────────── */

export const platforms = sqliteTable('platforms', {
  id: text().primaryKey(),
  name: text().notNull(),
  kind: text().notNull().default('other'),
  color: text(),
  currency: text().notNull().default('USD'),
  creditsName: text().notNull().default(''),
  creditPrice: real().notNull().default(0),
  defaultFeePercent: real().notNull().default(0),
  preChecklist: text({ mode: 'json' })
    .$type<{ id: string; label: string }[]>()
    .notNull()
    .default([]),
  notes: text().notNull().default(''),
  archived: integer({ mode: 'boolean' }).notNull().default(false),
  position: real().notNull().default(0),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull()
})

export const proposals = sqliteTable(
  'proposals',
  {
    ...base,
    platformId: text().notNull(),
    jobTitle: text().notNull(),
    jobUrl: text().notNull().default(''),
    jobDescription: text().notNull().default(''),
    niche: text().notNull().default(''),
    status: text().notNull().default('sent'),
    sentAt: integer(),
    credits: integer().notNull().default(0),
    boostCredits: integer().notNull().default(0),
    bidType: text().notNull().default('fixed'),
    bidAmount: real().notNull().default(0),
    feePercent: real(),
    coverLetter: text().notNull().default(''),
    templateId: text(),
    clientId: text(),
    clientName: text().notNull().default(''),
    clientCountry: text().notNull().default(''),
    clientRating: real(),
    clientSpent: real(),
    clientHireRate: real(),
    paymentVerified: integer({ mode: 'boolean' }),
    proposalsOnJob: text().notNull().default(''),
    checks: text({ mode: 'json' }).$type<string[]>().notNull().default([]),
    starred: integer({ mode: 'boolean' }).notNull().default(false),
    notes: text().notNull().default(''),
    repliedAt: integer(),
    hiredAt: integer(),
    projectId: text()
  },
  (t) => [
    index('proposals_platform_idx').on(t.platformId, t.status),
    index('proposals_sent_idx').on(t.sentAt)
  ]
)

export const creditTxs = sqliteTable(
  'credit_txs',
  {
    id: text().primaryKey(),
    platformId: text().notNull(),
    kind: text().notNull().default('purchase'),
    amount: integer().notNull(),
    cost: real().notNull().default(0),
    at: integer().notNull(),
    note: text().notNull().default(''),
    createdAt: integer().notNull()
  },
  (t) => [index('credit_txs_platform_idx').on(t.platformId, t.at)]
)

export const messageTemplates = sqliteTable('message_templates', {
  ...base,
  situation: text().notNull().default('proposal'),
  /** «Для чого»: freelance / jobs / any. The app always writes it (derived from the situation when not given). */
  purpose: text().notNull().default('any'),
  title: text().notNull(),
  trigger: text().notNull().default(''),
  body: text().notNull().default(''),
  /** Name of the first version (`body`); empty — «Основна». */
  bodyName: text().notNull().default(''),
  /** Further text versions: [{ name, body }] (translations, a short variant). */
  versions: text({ mode: 'json' }).$type<TemplateVersion[]>().notNull().default([]),
  note: text().notNull().default(''),
  /** «Тип завдання» from before: no longer edited, kept for search and export. */
  niche: text().notNull().default(''),
  copyCount: integer().notNull().default(0)
})

export const portfolioCases = sqliteTable('portfolio_cases', {
  ...base,
  title: text().notNull(),
  niche: text().notNull().default(''),
  client: text().notNull().default(''),
  problem: text().notNull().default(''),
  whatDone: text().notNull().default(''),
  result: text().notNull().default(''),
  stack: text().notNull().default(''),
  url: text().notNull().default(''),
  textEn: text().notNull().default(''),
  projectId: text(),
  coverPath: text()
})

export const redFlags = sqliteTable('red_flags', {
  ...base,
  title: text().notNull(),
  signs: text().notNull().default(''),
  action: text().notNull().default(''),
  severity: integer().notNull().default(2)
})

export const goals = sqliteTable('goals', {
  id: text().primaryKey(),
  title: text().notNull().default(''),
  metric: text().notNull(),
  period: text().notNull().default('month'),
  target: real().notNull(),
  platformId: text(),
  /** «Чистий дохід» counts only payments in this currency (never converted). */
  currency: text().notNull().default('USD'),
  active: integer({ mode: 'boolean' }).notNull().default(true),
  createdAt: integer().notNull()
})
