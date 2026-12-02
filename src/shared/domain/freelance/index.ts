/**
 * Freelance: platforms (Upwork, Freelancehunt, direct…), proposals pipeline, bid credits (Connects),
 * message templates, portfolio cases, red flags and goals.
 * Clients and contracts are the shared CRM clients/projects with a `platformId`.
 */

export { caseInputSchema, casePatchSchema, redFlagInputSchema, redFlagPatchSchema } from './cases'
export type {
  CaseInput,
  CasePatch,
  PortfolioCase,
  RedFlagInput,
  RedFlagPatch,
  RedFlag
} from './cases'
export { CREDIT_KINDS, creditTxInputSchema } from './credits'
export type { CreditKind, CreditTxInput, CreditTx, CreditsSummary } from './credits'
export {
  GOAL_METRICS,
  GOAL_PERIODS,
  goalInputSchema,
  goalPatchSchema,
  statsQuerySchema,
  hireSchema
} from './goals'
export type {
  GoalMetric,
  GoalPeriod,
  GoalInput,
  GoalPatch,
  Goal,
  GoalProgress,
  FunnelRow,
  FreelanceStats,
  StatsQuery,
  HireInput
} from './goals'
export {
  PLATFORM_KINDS,
  VERIFIED_HINT,
  preCheckSchema,
  platformInputSchema,
  platformPatchSchema
} from './platforms'
export type { PlatformKind, PreCheck, PlatformInput, PlatformPatch, Platform } from './platforms'
export {
  PROPOSAL_STATUSES,
  PROPOSAL_STATUS_LABEL,
  BID_TYPES,
  PROPOSAL_COUNTS,
  PROPOSAL_COUNT_LABEL,
  proposalCountOf,
  proposalInputSchema,
  proposalPatchSchema,
  proposalListQuerySchema
} from './proposals'
export type {
  ProposalStatus,
  BidType,
  ProposalCount,
  ProposalInput,
  ProposalPatch,
  ProposalListQuery,
  Proposal
} from './proposals'
export {
  TEMPLATE_SITUATIONS,
  SITUATION_LABEL,
  templateSituationSchema,
  isBuiltinSituation,
  builtinSituationOf,
  situationLabel,
  TEMPLATE_PURPOSES,
  TEMPLATE_DIRECTIONS,
  PURPOSE_LABEL,
  SITUATION_PURPOSE,
  purposeFits,
  purposeOfSituation,
  withPurpose,
  TEMPLATE_VERSIONS_MAX,
  VERSION_NAME_PRESETS,
  DEFAULT_VERSION_NAME,
  templateVersionSchema,
  versionLabel,
  templateVersions,
  duplicateVersionName,
  templateInputSchema,
  templatePatchSchema
} from './templates'
export type {
  TemplateSituation,
  TemplatePurpose,
  TemplateDirection,
  TemplateVersion,
  TemplateInput,
  TemplatePatch,
  MessageTemplate
} from './templates'
export { VARIABLE_LABEL, variableLabel, templateVariables, fillTemplate } from './template-vars'
