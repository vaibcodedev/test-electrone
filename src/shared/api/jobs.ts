/** Job search. */

import type { ChipCountsQuery, PageQuery } from '../domain/common'
import type { FileSource } from '../domain/designs'
import type {
  Application,
  ApplicationDetails,
  ApplicationInput,
  ApplicationListQuery,
  ApplicationPatch,
  CheckinInput,
  Company,
  CompanyInput,
  CompanyPatch,
  DailyBoard,
  InterviewQuestion,
  JobBoard,
  JobBoardInput,
  JobBoardPatch,
  JobsOverview,
  JobStats,
  QuestionCategory,
  QuestionInput,
  QuestionListQuery,
  QuestionPatch,
  Resume,
  ResumeInput,
  ResumePatch,
  Stage,
  StageInput,
  StagePatch,
  StageWithApplication
} from '../domain/jobs'
import type { ChipCounts } from './common'

export interface JobsApi {
  boards(args?: { includeInactive?: boolean }): Promise<JobBoard[]>
  createBoard(input: JobBoardInput): Promise<JobBoard>
  updateBoard(args: { id: string; patch: JobBoardPatch }): Promise<JobBoard>
  /** Deletes a board with no applications or check-ins yet; otherwise a UserError (switch it off instead). */
  removeBoard(id: string): Promise<void>
  reorderBoards(ids: string[]): Promise<void>
  /** Board × day matrix (default 28 days) with today's status and streaks. */
  daily(args?: { days?: number }): Promise<DailyBoard[]>
  /** Manual «проверил сегодня» mark. */
  checkin(input: CheckinInput): Promise<void>

  list(query?: ApplicationListQuery & PageQuery): Promise<Application[]>
  get(id: string): Promise<ApplicationDetails | null>
  create(input: ApplicationInput): Promise<Application>
  update(args: { id: string; patch: ApplicationPatch }): Promise<Application>
  remove(id: string): Promise<void>
  /** Open applications whose follow-up date passed or with no answer for 7+ days. */
  followUps(): Promise<Application[]>
  /** A live vacancy with the same page (`linkKey`): the extension saves a page once. */
  findByUrl(url: string): Promise<Application | null>

  /** Adding a stage moves the application to «Собеседование»/«Тестовое» and creates calendar events. */
  addStage(input: StageInput): Promise<Stage>
  updateStage(args: { id: string; patch: StagePatch }): Promise<Stage>
  removeStage(id: string): Promise<void>
  upcoming(limit?: number): Promise<StageWithApplication[]>
  /** Finished or past stages, newest first (interview history). */
  pastStages(limit?: number): Promise<StageWithApplication[]>

  companies(query?: { search?: string } & PageQuery): Promise<Company[]>
  /** Company with this name (case-insensitive), if it exists — for «Вже є: Відкрити». */
  findCompany(name: string): Promise<Company | null>
  company(id: string): Promise<Company | null>
  createCompany(input: CompanyInput): Promise<Company>
  updateCompany(args: { id: string; patch: CompanyPatch }): Promise<Company>
  removeCompany(id: string): Promise<void>

  resumes(): Promise<Resume[]>
  createResume(args: { input: ResumeInput; source?: FileSource }): Promise<Resume>
  updateResume(args: { id: string; patch: ResumePatch }): Promise<Resume>
  replaceResumeFile(args: { id: string; source: FileSource }): Promise<Resume>
  removeResume(id: string): Promise<void>
  setResumeUploaded(args: { resumeId: string; boardId: string; uploaded: boolean }): Promise<void>

  questions(query?: QuestionListQuery & PageQuery): Promise<InterviewQuestion[]>
  /** Questions per category under the same search and tag as `questions` (chip counters). */
  questionCounts(query?: ChipCountsQuery): Promise<ChipCounts<QuestionCategory>>
  question(id: string): Promise<InterviewQuestion | null>
  createQuestion(input: QuestionInput): Promise<InterviewQuestion>
  updateQuestion(args: { id: string; patch: QuestionPatch }): Promise<InterviewQuestion>
  removeQuestion(id: string): Promise<void>
  topics(): Promise<string[]>
  practiceQueue(args?: {
    limit?: number
    category?: QuestionCategory
    group?: 'technical' | 'nontechnical'
  }): Promise<InterviewQuestion[]>
  reviewQuestion(args: { id: string; grade: number; extra?: boolean }): Promise<InterviewQuestion>
  /** Not-yet-due questions for extra practice: soonest due and weakest (lowest ease) first. */
  practiceExtra(args: {
    limit?: number
    category?: QuestionCategory
    group?: 'technical' | 'nontechnical'
    topic?: string
    excludeIds?: string[]
  }): Promise<InterviewQuestion[]>

  stats(args?: { from?: number; to?: number }): Promise<JobStats>
  overview(): Promise<JobsOverview>
}
