/** Clients and projects. */

import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { base } from './base'

/* ───────────── Clients & projects ───────────── */

export const clients = sqliteTable('clients', {
  ...base,
  name: text().notNull(),
  company: text().notNull().default(''),
  email: text().notNull().default(''),
  phone: text().notNull().default(''),
  messenger: text().notNull().default(''),
  website: text().notNull().default(''),
  notes: text().notNull().default(''),
  status: text().notNull().default('active'),
  currency: text().notNull().default('USD'),
  defaultBilling: text().notNull().default('fixed'),
  defaultRate: real().notNull().default(0),
  /* Freelance platform data (Upwork etc.) */
  platformId: text(),
  country: text().notNull().default(''),
  rating: real(),
  totalSpent: real(),
  hireRate: real(),
  paymentVerified: integer({ mode: 'boolean' }),
  howToCommunicate: text().notNull().default('')
})

export const projects = sqliteTable(
  'projects',
  {
    ...base,
    clientId: text().references(() => clients.id, { onDelete: 'set null' }),
    title: text().notNull(),
    description: text().notNull().default(''),
    status: text().notNull().default('active'),
    billing: text().notNull().default('hourly'),
    rate: real().notNull().default(0),
    fixedPrice: real().notNull().default(0),
    currency: text().notNull().default('USD'),
    budgetHours: real().notNull().default(0),
    startAt: integer(),
    dueAt: integer(),
    repoUrl: text().notNull().default(''),
    stagingUrl: text().notNull().default(''),
    prodUrl: text().notNull().default(''),
    adminUrl: text().notNull().default(''),
    /* Freelance contract data */
    platformId: text(),
    /** Platform service fee % for this contract; null = platform default. */
    feePercent: real(),
    proposalId: text(),
    /** When the project went «На паузі» (null when it isn't paused): a retainer is not billed from then on. */
    pausedAt: integer(),
    /** Whole calendar days of the retainer's earlier pauses (between start and end): never billed. */
    pausedDays: integer().notNull().default(0)
  },
  (t) => [index('projects_client_idx').on(t.clientId)]
)

export const credentials = sqliteTable('credentials', {
  id: text().primaryKey(),
  projectId: text().references(() => projects.id, { onDelete: 'cascade' }),
  clientId: text().references(() => clients.id, { onDelete: 'cascade' }),
  label: text().notNull(),
  url: text().notNull().default(''),
  login: text().notNull().default(''),
  /** base64 of safeStorage-encrypted bytes (or "plain:" prefix when OS encryption is unavailable). */
  secret: text().notNull().default(''),
  notes: text().notNull().default(''),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull(),
  /** CredentialKind; rows from before the kinds read as 'account' (url / login / secret as they were). */
  kind: text().notNull().default('account'),
  /** JSON of the kind's non-secret fields (host, port, engine…): shared/domain/credentials. */
  fields: text().notNull().default('{}'),
  /** SecretBox-encrypted JSON of the extra secrets (2FA, SSH key, passphrase, backup codes, secret pairs). */
  secrets: text().notNull().default(''),
  /** Finance subscription that pays for this access (no FK: the column is added in place, see migrations). */
  subscriptionId: text()
})

/**
 * FROZEN: the CRM time log before the app-wide timer. Migration 0022 copied every row into `time_records` (same ids,
 * source 'crm'); nothing reads or writes it any more and the JSON export skips it. Never remove it from the schema:
 * drizzle-kit would generate a DROP TABLE.
 */
export const timeEntries = sqliteTable(
  'time_entries',
  {
    id: text().primaryKey(),
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    description: text().notNull().default(''),
    startedAt: integer().notNull(),
    endedAt: integer(),
    minutes: integer().notNull().default(0),
    billable: integer({ mode: 'boolean' }).notNull().default(true),
    createdAt: integer().notNull()
  },
  (t) => [index('time_project_idx').on(t.projectId), index('time_started_idx').on(t.startedAt)]
)

export const payments = sqliteTable(
  'payments',
  {
    id: text().primaryKey(),
    projectId: text()
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    amount: real().notNull(),
    currency: text().notNull().default('USD'),
    status: text().notNull().default('expected'),
    dueAt: integer(),
    paidAt: integer(),
    /** The platform fee (%) fixed when the stage was marked paid: a later change of the fee never rewrites it. */
    feePercent: real(),
    note: text().notNull().default(''),
    createdAt: integer().notNull(),
    /** As incomes.rateToBase: the paid stage's rate on the day it was paid (cleared when the currency or that day changes). */
    rateToBase: real(),
    rateBase: text()
  },
  (t) => [index('payments_project_idx').on(t.projectId)]
)
