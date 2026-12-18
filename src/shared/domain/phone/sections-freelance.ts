/**
 * «Фриланс» on the phone (sections-more.ts): proposals, red flags, goals and the portfolio — text only (a case's cover
 * stays on the computer). The platforms' money is not here: it is in Доходи (balances, withdrawals).
 */
import { z } from 'zod'
import { favorite, id, num, record, str, ts } from './fields'

/** Proposals a snapshot carries at most: «Обране» first, then the newest sent (the page's order). */
export const PROPOSALS_MAX = 300

export const proposalSchema = z.object({
  ...record,
  favorite,
  platformId: id,
  jobTitle: str,
  jobUrl: str,
  niche: str,
  /** draft | sent | viewed | replied | interview | offer | hired | declined | no_reply | withdrawn | closed */
  status: str,
  sentAt: ts.nullable(),
  /** fixed | hourly */
  bidType: str,
  bidAmount: num,
  clientName: str,
  clientCountry: str,
  coverLetter: str,
  notes: str,
  starred: z.boolean()
})

export const proposalsSchema = z.object({
  items: z.array(proposalSchema),
  /** The platforms (live ones): the form's choice and the filter, with the currency a bid is in. */
  platforms: z.array(z.object({ id, name: str, color: str.nullable(), currency: str }))
})

export const redFlagSchema = z.object({
  ...record,
  favorite,
  title: str,
  /** How to recognise it. */
  signs: str,
  /** What to do. */
  action: str,
  /** 1 — обережно, 2 — серйозно, 3 — критично. */
  severity: num
})

/** An active goal with its progress as Vault counted it for the current week or month. */
export const goalSchema = z.object({
  id,
  title: str,
  /** net_income | proposals | replies | contracts | reply_rate | hire_rate */
  metric: str,
  /** week | month */
  period: str,
  target: num,
  current: num,
  ratio: num,
  currency: str,
  /** null — every platform. */
  platformName: str.nullable(),
  periodStart: ts,
  periodEnd: ts
})

/** A portfolio case by its name: what it is and where to see it (no cover, no texts). */
export const caseSchema = z.object({
  ...record,
  favorite,
  title: str,
  niche: str,
  client: str,
  stack: str,
  url: str
})

export const freelanceSectionSchemas = {
  proposals: proposalsSchema,
  redflags: z.array(redFlagSchema),
  goals: z.array(goalSchema),
  portfolio: z.array(caseSchema)
} as const
