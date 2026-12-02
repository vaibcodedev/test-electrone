/**
 * Job search: job boards with a daily habit, applications pipeline with interview stages
 * (synced to the calendar), companies, resume versions, and an interview question bank with SRS practice.
 */

export {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABEL,
  WORK_FORMATS,
  applicationInputSchema,
  applicationPatchSchema,
  applicationListQuerySchema,
  STAGE_KINDS,
  STAGE_STATUSES,
  stageInputSchema,
  stagePatchSchema
} from './applications'
export type {
  ApplicationStatus,
  WorkFormat,
  ApplicationInput,
  ApplicationPatch,
  ApplicationListQuery,
  Application,
  StageKind,
  StageStatus,
  StageInput,
  StagePatch,
  Stage,
  StageWithApplication,
  ApplicationDetails,
  JobFunnelRow,
  JobStats,
  JobsOverview
} from './applications'
export { jobBoardInputSchema, jobBoardPatchSchema, checkinSchema } from './boards'
export type {
  JobBoardInput,
  JobBoardPatch,
  JobBoard,
  BoardDay,
  DailyBoard,
  CheckinInput
} from './boards'
export {
  COMPANY_SIZES,
  COMPANY_SIZE_LABEL,
  companySizeOf,
  companyInputSchema,
  companyPatchSchema,
  resumeInputSchema,
  resumePatchSchema
} from './companies'
export type {
  CompanySize,
  CompanyInput,
  CompanyPatch,
  Company,
  ResumeInput,
  ResumePatch,
  Resume
} from './companies'
export {
  QUESTION_CATEGORIES,
  QUESTION_GROUPS,
  NON_TECH_CATEGORIES,
  groupOf,
  questionInputSchema,
  questionPatchSchema,
  questionListQuerySchema,
  questionReviewSchema
} from './questions'
export type {
  QuestionCategory,
  QuestionGroup,
  QuestionInput,
  QuestionPatch,
  QuestionListQuery,
  InterviewQuestion
} from './questions'
