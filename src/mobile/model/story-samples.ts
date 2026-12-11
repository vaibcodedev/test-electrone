/** Records for the phone app's stories (Storybook only): built by the real model from a small snapshot. */
import { PHONE_SECTIONS, type OutboxEntry, type PhoneSnapshot } from '@shared/domain/phone'
import type { OutboxSnapshotView } from './pending'
import { sectionViews } from './sections'
import type { Entry, SectionView } from './types'

const NOW = new Date(2026, 11, 10, 18, 0).getTime()
const D = 86_400_000

export const SAMPLE_SNAPSHOT: PhoneSnapshot = {
  format: 'vault-phone-snapshot',
  protocol: 1,
  createdAt: NOW,
  appVersion: '0.1.0',
  tagColors: { shopify: '#d4f542', терміново: '#f06b6b', seo: '#3fbf9b' },
  inbox: {
    key: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    sections: [...PHONE_SECTIONS],
    platforms: [{ id: 'p1', name: 'Upwork' }],
    edits: true
  },
  sections: {
    checklists: [
      {
        id: 't1',
        updatedAt: NOW - 5 * D,
        tags: [],
        title: 'Деплой',
        description: 'Перед кожним релізом.',
        kind: 'template',
        total: 3,
        done: 0,
        items: [
          { id: 'ti1', text: 'Тести зелені', hint: '', section: '', done: false },
          { id: 'ti2', text: 'Версію піднято', hint: '', section: '', done: false },
          { id: 'ti3', text: 'Реліз опубліковано', hint: '', section: '', done: false }
        ]
      },
      {
        id: 'c1',
        updatedAt: NOW - 3_600_000,
        tags: ['seo'],
        title: 'Bloom Store — запуск',
        description: 'Базова технічна й контентна оптимізація.',
        kind: 'run',
        total: 4,
        done: 2,
        items: [
          { text: 'robots.txt і sitemap.xml', hint: '', section: 'Технічне', done: true },
          {
            text: 'Канонічні URL',
            hint: 'Перевірити в Search Console',
            section: 'Технічне',
            done: true
          },
          { text: 'Унікальні title', hint: '', section: 'Контент', done: false },
          { text: 'alt у зображень', hint: '', section: 'Контент', done: false }
        ]
      }
    ],
    ideas: [
      {
        id: 'i1',
        updatedAt: NOW - 3_600_000,
        tags: ['shopify', 'терміново'],
        title: 'Плагін для Shopify: швидкі превью колекцій',
        body: 'Генерувати **превью** колекцій із метафілдів.\n\n```ts\nconst x = await loader()\n```',
        status: 'in_progress',
        impact: 3
      }
    ],
    bookmarks: [
      {
        id: 'b1',
        updatedAt: NOW - D,
        tags: [],
        title: 'Electron security checklist',
        url: 'https://www.electronjs.org/docs/latest/tutorial/security',
        kind: 'docs',
        description: 'Офіційний чек-лист безпеки.',
        siteName: 'electronjs.org',
        status: 'in_progress',
        reading: true,
        progress: 40,
        rating: 4,
        notes: ''
      }
    ],
    debts: {
      summary: {
        count: 1,
        owe: { UAH: 8_830, USD: 300 },
        owed: {},
        dueThisMonth: { UAH: 526.5 },
        next: {
          title: 'Кредитка',
          at: NOW + 15 * D,
          amount: 526.5,
          currency: 'UAH',
          overdue: false
        }
      },
      items: [
        {
          id: 'd1',
          updatedAt: NOW,
          title: 'Кредитка',
          direction: 'owe',
          kind: 'card',
          currency: 'UAH',
          balance: 8_830,
          startBalance: 10_000,
          status: 'open',
          closedAt: null,
          dueAt: null,
          payDay: 25,
          rate: 3,
          ratePeriod: 'month',
          minPayment: 526.5,
          required: 526.5,
          paidThisMonth: 2_000,
          nextDueAt: NOW + 15 * D,
          overdue: null,
          charged: 330,
          note: '',
          minPercent: 5,
          graceUntil: null,
          paymentsLeft: null,
          monthlyFee: null,
          feeStopsEarly: false
        }
      ]
    }
  }
}

export const SAMPLE_SECTIONS: SectionView[] = sectionViews(SAMPLE_SNAPSHOT)

export const sampleSection = (id: SectionView['id']): SectionView =>
  SAMPLE_SECTIONS.find((s) => s.id === id) ?? SAMPLE_SECTIONS[0]

export const sampleEntry = (id: SectionView['id']): Entry => sampleSection(id).groups[0].entries[0]

/** Things added on the phone: one waiting, one refused, one just added. */
export const SAMPLE_OUTBOX: OutboxEntry[] = [
  {
    id: 'o1',
    op: {
      type: 'idea.create',
      title: 'Темна тема для віджета',
      body: '',
      status: 'inbox',
      impact: 0
    },
    createdAt: NOW,
    state: 'queued',
    message: null
  },
  {
    id: 'o2',
    op: {
      type: 'idea.create',
      title: 'Синхронізація з Notion',
      body: '',
      status: 'inbox',
      impact: 2
    },
    createdAt: NOW,
    state: 'rejected',
    message: 'Розділ «Ідеї» більше не надсилається на телефон'
  },
  {
    id: 'o3',
    op: {
      type: 'checklist.start',
      templateId: 't1',
      title: 'Деплой — 10 грудня',
      projectId: null,
      ticks: [{ item: 'ti1', done: true, at: NOW }]
    },
    createdAt: NOW,
    state: 'sent',
    message: null
  }
]

/** A change of the sample idea waiting for Vault, and one Vault refused. */
export const SAMPLE_EDITS: OutboxEntry[] = [
  {
    id: 'o5',
    op: {
      type: 'idea.update',
      id: 'i1',
      baseUpdatedAt: NOW - 3_600_000,
      title: 'Плагін для Shopify: превью колекцій і фільтри'
    },
    createdAt: NOW,
    state: 'queued',
    message: null
  },
  {
    id: 'o6',
    op: {
      type: 'bookmark.update',
      id: 'b1',
      baseUpdatedAt: NOW - D - 1,
      notes: 'Прочитати розділ про CSP'
    },
    createdAt: NOW,
    state: 'rejected',
    message: 'Запис змінили на комп’ютері пізніше — оновіть копію на телефоні й повторіть правку'
  }
]

export const SAMPLE_OUTBOX_VIEW: OutboxSnapshotView = {
  entries: SAMPLE_OUTBOX,
  recent: [
    {
      entry: {
        ...SAMPLE_OUTBOX[0],
        id: 'o4',
        op: { ...SAMPLE_OUTBOX[0].op, title: 'Експорт у CSV' } as OutboxEntry['op']
      },
      message: null,
      ref: { type: 'idea', id: 'new' }
    }
  ]
}
