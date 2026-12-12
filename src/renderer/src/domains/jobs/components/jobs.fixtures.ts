import type { Tag } from '@shared/domain/common'
import type {
  Application,
  ApplicationDetails,
  BoardDay,
  Company,
  DailyBoard,
  InterviewQuestion,
  JobBoard,
  Resume,
  Stage,
  StageWithApplication
} from '@shared/domain/jobs'

export const DAY = 86_400_000
export const NOW = Date.now()
const BASE = { createdAt: NOW - 30 * DAY, updatedAt: NOW - DAY, deletedAt: null }

export const TAGS: Tag[] = [
  { id: 't1', name: 'Remote', color: 'lime', createdAt: NOW },
  { id: 't2', name: 'React', color: 'sky', createdAt: NOW }
]

export const BOARDS: JobBoard[] = [
  {
    id: 'b1',
    name: 'DOU',
    url: 'https://jobs.dou.ua',
    color: '#3b9dff',
    dailyTarget: 5,
    weekdays: [1, 2, 3, 4, 5],
    active: true,
    notes: '',
    position: 1,
    createdAt: NOW,
    updatedAt: NOW
  },
  {
    id: 'b2',
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/jobs',
    color: '#0a66c2',
    dailyTarget: 3,
    weekdays: [1, 2, 3, 4, 5, 6, 0],
    active: true,
    notes: '',
    position: 2,
    createdAt: NOW,
    updatedAt: NOW
  }
]

export const APPLICATION: Application = {
  ...BASE,
  id: 'a1',
  tags: TAGS,
  title: 'Senior React Developer',
  companyId: 'co1',
  companyName: 'Northwind Studio',
  boardId: 'b1',
  url: 'https://jobs.example.com/senior-react',
  description: 'Розробка клієнтської частини SaaS-платформи: **React**, TypeScript, тести.',
  status: 'interview',
  appliedAt: NOW - 8 * DAY,
  salaryMin: 4000,
  salaryMax: 5500,
  currency: 'USD',
  format: 'remote',
  location: 'Київ',
  resumeId: 'r1',
  templateId: null,
  coverLetter: 'Вітаю! Мене зацікавила ваша вакансія…',
  contact: 'hr@example.com',
  followUpAt: null,
  notes: 'Питати про релокацію та бюджет на навчання.',
  repliedAt: NOW - 5 * DAY,
  offerAt: null,
  closedAt: null,
  company: 'Northwind Studio',
  nextStage: { id: 's1', kind: 'technical', at: NOW + DAY },
  stageCount: 2
}
export const APPLICATION_BARE: Application = {
  ...APPLICATION,
  id: 'a2',
  tags: [],
  title: 'Нова вакансія',
  companyId: null,
  companyName: '',
  company: '',
  boardId: null,
  url: '',
  description: '',
  status: 'saved',
  appliedAt: null,
  salaryMin: null,
  salaryMax: null,
  location: '',
  resumeId: null,
  coverLetter: '',
  contact: '',
  notes: '',
  repliedAt: null,
  nextStage: null,
  stageCount: 0
}
export const APPLICATIONS: Application[] = [
  APPLICATION_BARE,
  { ...APPLICATION, id: 'a3', status: 'applied', nextStage: null, stageCount: 0 },
  { ...APPLICATION, id: 'a4', status: 'replied', title: 'Frontend Engineer', nextStage: null },
  APPLICATION,
  { ...APPLICATION, id: 'a5', status: 'test', title: 'React/Node Developer' },
  { ...APPLICATION, id: 'a6', status: 'offer', title: 'Tech Lead', salaryMax: 7000 },
  { ...APPLICATION, id: 'a7', status: 'rejected', nextStage: null, closedAt: NOW - DAY }
]

export const STAGES: Stage[] = [
  {
    id: 's1',
    applicationId: 'a1',
    kind: 'technical',
    title: 'Технічна співбесіда',
    at: NOW + DAY,
    durationMin: 60,
    deadlineAt: null,
    status: 'planned',
    location: 'https://meet.example.com/abc-defg',
    notes: '',
    interviewers: 'Олена, тімлід',
    eventId: 'ev1',
    deadlineEventId: null,
    createdAt: NOW,
    updatedAt: NOW
  },
  {
    id: 's2',
    applicationId: 'a1',
    kind: 'screening',
    title: '',
    at: NOW - 4 * DAY,
    durationMin: 30,
    deadlineAt: null,
    status: 'passed',
    location: 'Zoom',
    notes: 'Сподобалась команда.',
    interviewers: '',
    eventId: null,
    deadlineEventId: null,
    createdAt: NOW,
    updatedAt: NOW
  }
]
export const STAGE_ROWS: StageWithApplication[] = STAGES.map((s) => ({
  ...s,
  applicationTitle: 'Senior React Developer',
  company: 'Northwind Studio'
}))

export const QUESTION: InterviewQuestion = {
  ...BASE,
  id: 'q1',
  tags: TAGS,
  category: 'technical',
  topic: 'React',
  question: 'У чому різниця між useMemo і useCallback?',
  answer: '`useMemo` кешує значення, `useCallback` — саму функцію.',
  lang: 'uk',
  difficulty: 2,
  companyId: null,
  applicationId: null,
  ease: 2.5,
  intervalDays: 6,
  repetitions: 3,
  lapses: 1,
  dueAt: NOW - DAY,
  lastReviewedAt: NOW - 6 * DAY
}
export const QUESTION_NEW: InterviewQuestion = {
  ...QUESTION,
  id: 'q2',
  tags: [],
  category: 'behavioral',
  topic: '',
  question: 'Розкажіть про складний конфлікт у команді.',
  answer: '',
  repetitions: 0,
  lapses: 0,
  intervalDays: 0,
  dueAt: NOW + 2 * DAY,
  lastReviewedAt: null
}

export const COMPANY: Company = {
  ...BASE,
  id: 'co1',
  tags: TAGS,
  name: 'Northwind Studio',
  website: 'https://northwind.example.com',
  reviewsUrl: 'https://reviews.example.com/northwind',
  stack: 'React, TypeScript, Node.js',
  size: '51–200',
  location: 'Київ, віддалено',
  contacts: 'hr@northwind.example.com',
  notes: 'Дві співбесіди, швидко відповідають.',
  rating: 4,
  applicationCount: 3,
  activeCount: 1
}

export const RESUME: Resume = {
  id: 'r1',
  title: 'Frontend 2026',
  changes: 'Додано досвід із Next.js і тестів.',
  isCurrent: true,
  filePath: null,
  fileName: 'resume-frontend-2026.pdf',
  mime: 'application/pdf',
  size: 184_320,
  createdAt: NOW - 20 * DAY,
  updatedAt: NOW - 5 * DAY,
  boards: [{ boardId: 'b1', uploadedAt: NOW - 4 * DAY }],
  sent: 14,
  replied: 4,
  replyRate: 29
}

const dayKeyOf = (offset: number): string => {
  const d = new Date(NOW - offset * DAY)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${dd}`
}
const history = (boardId: string, target: number): BoardDay[] =>
  Array.from({ length: 28 }, (_, i) => {
    const offset = 27 - i
    const applied = offset % 5 === 0 ? 0 : offset % 3 === 0 ? target : 1 + (offset % 3)
    return {
      boardId,
      day: dayKeyOf(offset),
      applied,
      checked: false,
      done: applied >= target,
      expected: offset % 7 !== 0
    }
  })
export const DAILY: DailyBoard[] = BOARDS.map((b) => {
  const days = history(b.id, b.dailyTarget)
  return { ...b, today: days[days.length - 1], streak: 6, history: days }
})

export const DETAILS: ApplicationDetails = { ...APPLICATION, stages: STAGES, questions: [QUESTION] }
export const DETAILS_BARE: ApplicationDetails = {
  ...APPLICATION_BARE,
  stages: [],
  questions: []
}
