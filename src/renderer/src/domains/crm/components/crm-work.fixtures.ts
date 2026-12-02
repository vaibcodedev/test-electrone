import type { CrmOverview, Payment, RunningTimer, TimeEntry } from '@shared/domain/crm'
import type { Credential } from '@shared/domain/credentials'
import { DAY, NOW } from './crm.fixtures'

export const PAYMENTS: Payment[] = [
  {
    id: 'pay1',
    projectId: 'p1',
    amount: 1600,
    currency: 'USD',
    status: 'paid',
    dueAt: NOW - 20 * DAY,
    paidAt: NOW - 18 * DAY,
    note: 'Передоплата 50%',
    createdAt: NOW - 40 * DAY,
    overdue: false
  },
  {
    id: 'pay2',
    projectId: 'p1',
    amount: 800,
    currency: 'USD',
    status: 'invoiced',
    dueAt: NOW - 3 * DAY,
    paidAt: null,
    note: 'Етап 2',
    createdAt: NOW - 10 * DAY,
    overdue: true
  },
  {
    id: 'pay3',
    projectId: 'p1',
    amount: 800,
    currency: 'USD',
    status: 'expected',
    dueAt: NOW + 20 * DAY,
    paidAt: null,
    note: '',
    createdAt: NOW - 10 * DAY,
    overdue: false
  }
]

export const ENTRIES: TimeEntry[] = [
  {
    id: 'e1',
    projectId: 'p1',
    description: 'Верстка каталогу',
    startedAt: NOW - 5 * 3_600_000,
    endedAt: NOW - 3 * 3_600_000,
    minutes: 120,
    billable: true,
    createdAt: NOW
  },
  {
    id: 'e2',
    projectId: 'p1',
    description: 'Дзвінок із клієнтом',
    startedAt: NOW - 8 * 3_600_000,
    endedAt: NOW - 7 * 3_600_000,
    minutes: 45,
    billable: false,
    createdAt: NOW
  }
]

export const RUNNING: RunningTimer = {
  ...ENTRIES[0],
  id: 'e3',
  endedAt: null,
  minutes: 0,
  startedAt: NOW - 25 * 60_000,
  projectTitle: 'Редизайн інтернет-магазину'
}

export const OVERVIEW: CrmOverview = {
  monthMinutes: 4560,
  weekMinutes: 1260,
  paidThisMonth: { USD: 2400, UAH: 30000 },
  outstanding: { USD: 1600 },
  activeProjects: 5,
  totalProjects: 12,
  overduePayments: 1,
  projectsByStatus: { lead: 1, active: 5, paused: 1, done: 4, cancelled: 1 },
  byPlatform: { pl1: { clients: 3, projects: 6 }, direct: { clients: 2, projects: 3 } }
}

const CRED = {
  projectId: 'p1',
  clientId: null,
  label: '',
  url: '',
  login: '',
  hasSecret: true,
  notes: '',
  fields: {},
  secretsSet: [],
  subscriptionId: null,
  payment: null,
  createdAt: NOW,
  updatedAt: NOW
} satisfies Omit<Credential, 'id' | 'kind'>

/** Obviously fake accesses: values are never real, secrets are not even present (only "stored" flags). */
export const CREDENTIALS: Credential[] = [
  {
    ...CRED,
    id: 'k1',
    kind: 'account',
    label: 'Адмінка магазину',
    url: 'https://shop.example.com/admin',
    login: 'demo-admin',
    secretsSet: ['totp']
  },
  {
    ...CRED,
    id: 'k2',
    kind: 'server',
    label: 'VPS Hetzner',
    fields: { host: '203.0.113.10', port: 22, provider: 'Hetzner' },
    login: 'deploy',
    secretsSet: ['privateKey']
  },
  {
    ...CRED,
    id: 'k3',
    kind: 'database',
    label: 'Продакшн-БД',
    fields: { host: 'db.example.com', engine: 'postgresql', database: 'shop' },
    login: 'shop_user'
  },
  {
    ...CRED,
    id: 'k4',
    kind: 'apiKey',
    label: 'Stripe',
    fields: { service: 'Stripe', scopes: 'read', expiresAt: NOW + 7 * DAY }
  },
  {
    ...CRED,
    id: 'k5',
    kind: 'hosting',
    label: 'Домен shop.example.com',
    fields: { domain: 'shop.example.com', renewAt: NOW - 3 * DAY },
    login: 'registrar-demo'
  },
  {
    ...CRED,
    id: 'k6',
    kind: 'other',
    label: 'Інше',
    hasSecret: false,
    fields: { pairs: [{ name: 'Код доступу', value: '', secret: true, hasValue: true }] }
  }
]
