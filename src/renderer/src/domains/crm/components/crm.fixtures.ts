import type { Tag } from '@shared/domain/common'
import type { Client, ClientSummary, ProjectSummary } from '@shared/domain/crm'
import type { Platform } from '@shared/domain/freelance'

export const DAY = 86_400_000
export const NOW = Date.now()
const BASE = { createdAt: NOW - 90 * DAY, updatedAt: NOW - 2 * DAY, deletedAt: null }

export const TAGS: Tag[] = [
  { id: 't1', name: 'Лендінг', color: 'lime', createdAt: NOW },
  { id: 't2', name: 'React', color: 'sky', createdAt: NOW }
]

export const PLATFORMS: Platform[] = [
  {
    id: 'pl1',
    name: 'Upwork',
    kind: 'upwork',
    color: 'lime',
    currency: 'USD',
    creditsName: 'Connects',
    creditPrice: 0.15,
    defaultFeePercent: 10,
    preChecklist: [],
    notes: '',
    archived: false,
    position: 1,
    createdAt: NOW,
    updatedAt: NOW
  },
  {
    id: 'pl2',
    name: 'Freelancehunt',
    kind: 'freelancehunt',
    color: 'sky',
    currency: 'UAH',
    creditsName: '',
    creditPrice: 0,
    defaultFeePercent: 0,
    preChecklist: [],
    notes: '',
    archived: false,
    position: 2,
    createdAt: NOW,
    updatedAt: NOW
  }
]

export const CLIENT: Client = {
  ...BASE,
  id: 'c1',
  tags: TAGS,
  name: 'Олена Коваленко',
  company: 'Northwind Studio',
  email: 'olena@example.com',
  phone: '+380 67 123 45 67',
  messenger: '@olena_kv',
  website: 'https://northwind.example.com',
  notes: 'Працює з Києва, відповідає швидко.',
  status: 'active',
  currency: 'USD',
  defaultBilling: 'hourly',
  defaultRate: 35,
  platformId: 'pl1',
  country: 'Україна',
  rating: 4.9,
  totalSpent: 18500,
  hireRate: 82,
  paymentVerified: true,
  howToCommunicate: 'Коротко, у Telegram, до 18:00.'
}

const SUMMARY = {
  projectCount: 4,
  activeProjectCount: 2,
  trackedMinutes: 5430,
  paid: { USD: 4200 },
  outstanding: { USD: 1300 },
  overduePayments: 0,
  overdue: {}
}

export const CLIENT_SUMMARY: ClientSummary = { ...CLIENT, ...SUMMARY, credentialCount: 2 }
export const CLIENT_BARE: ClientSummary = {
  ...CLIENT_SUMMARY,
  id: 'c2',
  tags: [],
  name: 'Іван',
  company: '',
  email: '',
  phone: '',
  messenger: '',
  website: '',
  notes: '',
  platformId: null,
  country: '',
  rating: null,
  totalSpent: null,
  hireRate: null,
  paymentVerified: null,
  howToCommunicate: '',
  defaultBilling: 'none',
  defaultRate: 0,
  projectCount: 0,
  activeProjectCount: 0,
  trackedMinutes: 0,
  paid: {},
  outstanding: {}
}
export const CLIENT_AVOID: ClientSummary = {
  ...CLIENT_SUMMARY,
  id: 'c3',
  status: 'avoid',
  name: 'Максим Дуже-Довгопрізвищенко-Старомиколаївський',
  company: 'Міжнародна корпорація глобальних рішень «Горизонт-Плюс»',
  overduePayments: 2,
  overdue: { USD: 900 }
}

export const PROJECT: ProjectSummary = {
  ...BASE,
  id: 'p1',
  tags: TAGS,
  clientId: 'c1',
  title: 'Редизайн інтернет-магазину',
  description: 'Новий каталог, кошик і оплата.',
  status: 'active',
  billing: 'fixed',
  rate: 0,
  fixedPrice: 3200,
  currency: 'USD',
  budgetHours: 120,
  startAt: NOW - 30 * DAY,
  dueAt: NOW + 2 * DAY,
  repoUrl: 'https://github.com/example/shop',
  stagingUrl: 'https://staging.shop.example.com',
  prodUrl: 'https://shop.example.com',
  adminUrl: '',
  platformId: 'pl1',
  feePercent: 10,
  proposalId: null,
  pausedAt: null,
  pausedDays: 0,
  clientName: 'Northwind Studio',
  credentialCount: 0,
  platformName: 'Upwork',
  effectiveFeePercent: 10,
  netPaid: { USD: 1440 },
  trackedMinutes: 3600,
  earnedAmount: 2000,
  effectiveRate: 33,
  retainerMonths: 0,
  paidAmount: 1600,
  paid: { USD: 1600 },
  outstandingAmount: 1600,
  overduePayments: 0,
  overdue: {}
}
export const PROJECT_HOURLY: ProjectSummary = {
  ...PROJECT,
  id: 'p2',
  billing: 'hourly',
  rate: 35,
  fixedPrice: 0,
  dueAt: null,
  title: 'Підтримка CRM',
  platformId: null,
  platformName: null
}
export const PROJECT_OVERDUE: ProjectSummary = {
  ...PROJECT,
  id: 'p3',
  dueAt: NOW - 5 * DAY,
  overduePayments: 1,
  overdue: { USD: 800 }
}
