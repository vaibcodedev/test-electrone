/**
 * Database schema. Conventions:
 * - ids are random text (crypto.randomUUID), timestamps are integer epoch ms;
 * - top-level entities have created_at/updated_at/deleted_at (soft delete → trash);
 * - cross-cutting relations (tags, links, pins, attachments) are polymorphic on (entity_type, entity_id);
 * - child rows (columns, checklist items, time entries…) cascade with their parent.
 * Full-text search lives in the FTS5 table `search_index` (custom migration, not modelled here).
 */

export { clients, projects, credentials, timeEntries, payments } from './crm'
export { timeRecords } from './time'
export { tags, entityTags, entityLinks, pins, attachments } from './cross-cutting'
export { debts, debtEntries, finPlans, planContributions, planSettings } from './debts-plans'
export {
  subscriptions,
  incomes,
  regularIncomes,
  livingLimits,
  expenses,
  withdrawals,
  cashBalances
} from './finance'
export {
  platforms,
  proposals,
  creditTxs,
  messageTemplates,
  portfolioCases,
  redFlags,
  goals
} from './freelance'
export {
  jobBoards,
  boardCheckins,
  companies,
  resumes,
  resumeBoards,
  applications,
  applicationStages,
  interviewQuestions
} from './jobs'
export {
  claudeItems,
  libraries,
  uiComponents,
  designs,
  moodboards,
  moodboardItems,
  snippets,
  problems,
  bookmarks,
  words,
  wordReviews
} from './knowledge'
export {
  ideas,
  boards,
  boardColumns,
  cards,
  cardChecklist,
  checklists,
  checklistItems,
  events,
  notes,
  devProjects,
  weeklyReviews
} from './workspace'
