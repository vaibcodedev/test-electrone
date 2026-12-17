import type { Tag } from '@shared/domain/common'
import type {
  CreditTx,
  CreditsSummary,
  FreelanceStats,
  FunnelRow,
  Goal,
  GoalProgress,
  MessageTemplate,
  Platform,
  PortfolioCase,
  Proposal,
  RedFlag
} from '@shared/domain/freelance'

export const DAY = 86_400_000
export const NOW = Date.now()
const BASE = { createdAt: NOW - 60 * DAY, updatedAt: NOW - DAY, deletedAt: null }

export const TAGS: Tag[] = [
  { id: 't1', name: 'Лендінг', color: 'lime', createdAt: NOW },
  { id: 't2', name: 'React', color: 'sky', createdAt: NOW }
]

export const PLATFORM: Platform = {
  id: 'pl1',
  name: 'Upwork',
  kind: 'upwork',
  color: '#6fda44',
  currency: 'USD',
  creditsName: 'Connects',
  creditPrice: 0.15,
  defaultFeePercent: 10,
  preChecklist: [
    { id: 'c1', label: 'Оплату клієнта верифіковано' },
    { id: 'c2', label: 'Бюджет відповідає ставці' },
    { id: 'c3', label: 'Прочитано опис до кінця' }
  ],
  notes: 'Основний майданчик.',
  archived: false,
  position: 1,
  createdAt: NOW,
  updatedAt: NOW
}
export const PLATFORM_NO_CREDITS: Platform = {
  ...PLATFORM,
  id: 'pl2',
  name: 'Freelancehunt',
  kind: 'freelancehunt',
  color: '#3b9dff',
  currency: 'UAH',
  creditsName: '',
  creditPrice: 0,
  defaultFeePercent: 0,
  preChecklist: []
}
export const PLATFORMS: Platform[] = [PLATFORM, PLATFORM_NO_CREDITS]

export const PROPOSAL: Proposal = {
  ...BASE,
  id: 'pr1',
  tags: TAGS,
  platformId: 'pl1',
  jobTitle: 'React-розробник для редизайну інтернет-магазину',
  jobUrl: 'https://www.upwork.com/jobs/example',
  jobDescription:
    'Потрібен розробник на **React** для оновлення каталогу та кошика. Досвід із Stripe — плюс.',
  niche: 'E-commerce',
  status: 'sent',
  sentAt: NOW - 4 * DAY,
  credits: 16,
  boostCredits: 8,
  bidType: 'fixed',
  bidAmount: 1800,
  feePercent: 10,
  coverLetter: 'Вітаю! Я вже робив подібний каталог для магазину одягу…',
  templateId: null,
  clientId: null,
  clientName: 'Northwind Studio',
  clientCountry: 'Німеччина',
  clientRating: 4.8,
  clientSpent: 24000,
  clientHireRate: 76,
  paymentVerified: true,
  proposalsOnJob: '10–15',
  checks: ['c1'],
  starred: false,
  notes: '',
  repliedAt: null,
  hiredAt: null,
  projectId: null
}
export const PROPOSAL_STATUSES_SAMPLE: Proposal[] = [
  { ...PROPOSAL, id: 'pr2', status: 'draft', sentAt: null, credits: 0, boostCredits: 0 },
  PROPOSAL,
  { ...PROPOSAL, id: 'pr3', status: 'replied', repliedAt: NOW - DAY, starred: true },
  { ...PROPOSAL, id: 'pr4', status: 'interview', jobTitle: 'Лендінг для SaaS' },
  { ...PROPOSAL, id: 'pr5', status: 'hired', hiredAt: NOW - DAY, jobTitle: 'Адмінка CRM' },
  { ...PROPOSAL, id: 'pr6', status: 'no_reply', sentAt: NOW - 12 * DAY },
  { ...PROPOSAL, id: 'pr7', status: 'declined', jobTitle: 'Міграція WordPress → Next.js' }
]
export const PROPOSAL_BARE: Proposal = {
  ...PROPOSAL,
  id: 'pr8',
  tags: [],
  jobTitle: 'Нова робота',
  jobUrl: '',
  jobDescription: '',
  niche: '',
  status: 'draft',
  sentAt: null,
  credits: 0,
  boostCredits: 0,
  bidAmount: 0,
  feePercent: null,
  coverLetter: '',
  clientName: '',
  clientCountry: '',
  clientRating: null,
  clientSpent: null,
  clientHireRate: null,
  paymentVerified: null,
  proposalsOnJob: '',
  checks: []
}

const RATIO = (current: number, target: number): number => Math.min(1.5, current / target)
const GOAL: Goal = {
  id: 'g1',
  title: '',
  metric: 'proposals',
  period: 'week',
  target: 15,
  platformId: 'pl1',
  currency: 'USD',
  active: true,
  createdAt: NOW
}
export const GOAL_PROGRESS: GoalProgress = {
  ...GOAL,
  current: 9,
  ratio: RATIO(9, 15),
  periodStart: NOW - 3 * DAY,
  periodEnd: NOW + 4 * DAY
}
export const GOAL_DONE: GoalProgress = {
  ...GOAL_PROGRESS,
  metric: 'net_income',
  period: 'month',
  target: 2000,
  current: 2300,
  currency: 'USD',
  ratio: RATIO(2300, 2000),
  title: 'Дохід за місяць'
}
export { GOAL }

export const CREDITS_SUMMARY: CreditsSummary = {
  platformId: 'pl1',
  purchased: 200,
  bonus: 20,
  refunded: 6,
  spent: 150,
  balance: 76,
  moneySpent: 30,
  avgCreditPrice: 0.15,
  contracts: 3,
  costPerContract: 10,
  creditsPerContract: 50
}
export const CREDIT_TXS: CreditTx[] = [
  {
    id: 'tx1',
    platformId: 'pl1',
    kind: 'purchase',
    amount: 80,
    cost: 12,
    at: NOW - 10 * DAY,
    note: 'Пакет 80',
    createdAt: NOW
  },
  {
    id: 'tx2',
    platformId: 'pl1',
    kind: 'bonus',
    amount: 10,
    cost: 0,
    at: NOW - 5 * DAY,
    note: '',
    createdAt: NOW
  }
]

export const FUNNEL_ROW: FunnelRow = {
  key: 'pl1',
  label: 'Upwork',
  sent: 42,
  replied: 11,
  interview: 5,
  hired: 3,
  replyRate: 26,
  hireRate: 7,
  credits: 520
}
export const FUNNEL_ROWS: FunnelRow[] = [
  FUNNEL_ROW,
  { ...FUNNEL_ROW, key: 'pl2', label: 'Freelancehunt', sent: 18, replied: 4, hired: 1, credits: 0 }
]
export const STATS: FreelanceStats = {
  range: { from: NOW - 90 * DAY, to: NOW },
  totals: { ...FUNNEL_ROW, key: 'all', label: 'Усього', sent: 60, replied: 15, hired: 4 },
  byNiche: [{ ...FUNNEL_ROW, key: 'ecom', label: 'E-commerce' }],
  byTemplate: [{ ...FUNNEL_ROW, key: 'tpl', label: 'Відгук: лендінг' }],
  byPlatform: FUNNEL_ROWS,
  weekly: [
    { week: '2026-11-02', sent: 8, replied: 2, hired: 0 },
    { week: '2026-11-09', sent: 12, replied: 3, hired: 1 },
    { week: '2026-11-16', sent: 10, replied: 4, hired: 1 }
  ],
  avgReplyHours: 18
}

export const CASE: PortfolioCase = {
  ...BASE,
  id: 'cs1',
  tags: TAGS,
  title: 'Інтернет-магазин одягу',
  niche: 'E-commerce',
  client: 'Northwind Studio',
  problem: 'Повільний каталог і низька конверсія кошика.',
  whatDone: 'Перебудував каталог на React, додав швидкий пошук і оплату Stripe.',
  result: 'Конверсія кошика зросла на 18%, час завантаження впав удвічі.',
  stack: 'React, TypeScript, Stripe',
  url: 'https://shop.example.com',
  textEn: 'Rebuilt the catalogue and checkout; conversion +18%.',
  projectId: null,
  coverPath: null
}
export const CASE_BARE: PortfolioCase = {
  ...CASE,
  id: 'cs2',
  tags: [],
  title: 'Порожній кейс',
  problem: '',
  whatDone: '',
  result: '',
  stack: '',
  url: '',
  textEn: ''
}

export const TEMPLATE: MessageTemplate = {
  ...BASE,
  id: 'tp1',
  tags: TAGS,
  situation: 'proposal',
  purpose: 'freelance',
  title: 'Відгук: лендінг',
  trigger: '',
  body: 'Вітаю, {name}! Бачу, що вам потрібен лендінг. Я зробив схожий для {company}…',
  bodyName: 'Українська',
  versions: [{ name: 'English', body: 'Hi {name}! I saw you need a landing page…' }],
  note: 'Працює краще з прикладом роботи.',
  copyCount: 14,
  usedIn: 20,
  replied: 7,
  hired: 2
}
export const TEMPLATE_TALK: MessageTemplate = {
  ...TEMPLATE,
  id: 'tp2',
  situation: 'small_talk',
  purpose: 'any',
  title: 'Як справи?',
  trigger: 'How are you?',
  body: 'Дякую, добре! А у вас?',
  versions: [],
  usedIn: 0,
  copyCount: 0
}

export const RED_FLAG: RedFlag = {
  ...BASE,
  id: 'rf1',
  tags: TAGS,
  title: 'Тестове без оплати на тиждень',
  signs: '«Зробіть невеликий проєкт, щоб ми оцінили»',
  action: 'Запропонувати платне тестове або пропустити',
  severity: 3
}
