/** Freelance: platforms, proposals, credits, templates, cases, red flags, goals. */

import type { FileSource } from '../domain/designs'
import type {
  CaseInput,
  CasePatch,
  CreditsSummary,
  CreditTx,
  CreditTxInput,
  FreelanceStats,
  Goal,
  GoalInput,
  GoalPatch,
  GoalProgress,
  HireInput,
  MessageTemplate,
  Platform,
  PlatformInput,
  PlatformPatch,
  PortfolioCase,
  Proposal,
  ProposalInput,
  ProposalListQuery,
  ProposalPatch,
  RedFlag,
  RedFlagInput,
  RedFlagPatch,
  StatsQuery,
  TemplateDirection,
  TemplateInput,
  TemplatePatch
} from '../domain/freelance'
import type { CrudApi } from './common'

export interface PlatformsApi {
  list(args?: { includeArchived?: boolean }): Promise<Platform[]>
  get(id: string): Promise<Platform | null>
  create(input: PlatformInput): Promise<Platform>
  update(args: { id: string; patch: PlatformPatch }): Promise<Platform>
  reorder(ids: string[]): Promise<void>
}

export interface ProposalsApi extends CrudApi<
  Proposal,
  ProposalInput,
  ProposalPatch,
  ProposalListQuery
> {
  /** Distinct niches used so far (for suggestions). */
  niches(): Promise<string[]>
  /** Sent proposals with no answer for N days (default 3) — time to follow up. */
  stale(args?: { days?: number; platformId?: string }): Promise<Proposal[]>
  /** Creates (or reuses) a CRM client and a contract from a won proposal; status → hired. */
  hire(input: HireInput): Promise<{ projectId: string; clientId: string }>
  /** Saves the cover letter as a new proposal template. */
  toTemplate(id: string): Promise<MessageTemplate>
}

export interface CreditsApi {
  list(args: { platformId: string }): Promise<CreditTx[]>
  add(input: CreditTxInput): Promise<CreditTx>
  remove(id: string): Promise<void>
  summary(args: { platformId: string }): Promise<CreditsSummary>
}

export interface TemplatesApi extends CrudApi<
  MessageTemplate,
  TemplateInput,
  TemplatePatch,
  { situation?: string; purpose?: TemplateDirection; search?: string; tagId?: string }
> {
  markCopied(id: string): Promise<void>
  /** The person's own situations that live templates use (built-in keys left out), alphabetically. */
  situations(): Promise<string[]>
}

export type CasesApi = CrudApi<
  PortfolioCase,
  CaseInput,
  CasePatch,
  { search?: string; niche?: string; tagId?: string }
> & {
  setCover(args: { id: string; source: FileSource }): Promise<PortfolioCase>
}

export type RedFlagsApi = CrudApi<RedFlag, RedFlagInput, RedFlagPatch, { search?: string }>

export interface GoalsApi {
  list(): Promise<Goal[]>
  progress(args?: { platformId?: string }): Promise<GoalProgress[]>
  create(input: GoalInput): Promise<Goal>
  update(args: { id: string; patch: GoalPatch }): Promise<Goal>
  remove(id: string): Promise<void>
}

export interface FreelanceApi {
  stats(query?: StatsQuery): Promise<FreelanceStats>
}
