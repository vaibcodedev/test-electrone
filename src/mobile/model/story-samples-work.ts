/**
 * The sections the phone got later, for the phone app's stories (Storybook only): problems, the calendar of the next
 * days (dated from now, so «Сьогодні» is always today), boards, vacancies and freelance — long names included, to see
 * them wrap.
 */
import type { PhoneSnapshot } from '@shared/domain/phone'
import { SAMPLE_SNAPSHOT } from './story-samples'

const HOUR = 3_600_000
const D = 24 * HOUR
const today = new Date()
today.setHours(0, 0, 0, 0)
const T = today.getTime()
const NOW = Date.now()
const rec = (id: string): { id: string; updatedAt: number; tags: string[] } => ({
  id,
  updatedAt: NOW - D,
  tags: []
})

export const SAMPLE_WORK_SNAPSHOT: PhoneSnapshot = {
  ...SAMPLE_SNAPSHOT,
  createdAt: NOW,
  sections: {
    problems: [
      {
        ...rec('pr1'),
        tags: ['seo'],
        title: 'Як прибрати hover на телефоні, щоб кнопка не залишалась підсвіченою після дотику',
        solution: 'Загорнути стилі в `@media (hover: hover)` — на сенсорних екранах вони не діють.',
        cause: 'iOS імітує hover після дотику.',
        errorText: '',
        context: 'iOS Safari',
        resolved: true
      },
      {
        ...rec('pr2'),
        title: 'Порт 47219 зайнятий',
        solution: '',
        cause: '',
        errorText: 'Error: listen EADDRINUSE: address already in use 127.0.0.1:47219',
        context: 'Electron',
        resolved: false
      }
    ],
    calendar: {
      from: T,
      to: T + 30 * D - 1,
      items: [
        {
          key: 'event:e1:1',
          source: 'event',
          refType: 'event',
          refId: 'e1',
          title: 'Дзвінок з клієнтом',
          startAt: T + 15 * HOUR,
          endAt: T + 16 * HOUR,
          allDay: false,
          done: false,
          color: null
        },
        {
          key: 'card:k1',
          source: 'card',
          refType: 'card',
          refId: 'k1',
          title: 'Здати макет головної сторінки інтернет-магазину квітів Bloom',
          startAt: T + D,
          endAt: null,
          allDay: true,
          done: false,
          color: null
        },
        {
          key: 'event:e2:2',
          source: 'interview',
          refType: 'application',
          refId: 'a1',
          title: 'Технічна співбесіда — Bloom',
          startAt: T + 2 * D + 11 * HOUR,
          endAt: T + 2 * D + 12 * HOUR,
          allDay: false,
          done: false,
          color: '#7c8cf8'
        },
        {
          key: 'event:e3:3',
          source: 'event',
          refType: 'event',
          refId: 'e3',
          title: 'Стоматолог',
          startAt: T + 12 * D + 9 * HOUR,
          endAt: null,
          allDay: false,
          done: false,
          color: null
        }
      ],
      events: [
        {
          ...rec('e1'),
          title: 'Дзвінок з клієнтом',
          description: 'Обговорити **дедлайн** і бюджет.',
          startAt: T + 15 * HOUR,
          endAt: T + 16 * HOUR,
          allDay: false,
          remindMinutes: 15,
          remind2Minutes: 1440,
          recurrence: 'weekly'
        },
        {
          ...rec('e3'),
          title: 'Стоматолог',
          description: '',
          startAt: T + 12 * D + 9 * HOUR,
          endAt: null,
          allDay: false,
          remindMinutes: 60,
          remind2Minutes: null,
          recurrence: 'none'
        }
      ]
    },
    boards: {
      boards: [{ ...rec('b1'), title: 'Bloom Store', description: '' }],
      columns: [
        { id: 'c1', boardId: 'b1', title: 'Зробити', isDone: false },
        { id: 'c2', boardId: 'b1', title: 'В роботі', isDone: false },
        { id: 'c3', boardId: 'b1', title: 'Готово', isDone: true }
      ],
      cards: [
        {
          ...rec('k1'),
          boardId: 'b1',
          columnId: 'c1',
          title: 'Здати макет головної сторінки інтернет-магазину квітів Bloom',
          description: 'Desktop і мобільна версії.',
          priority: 'high',
          dueAt: T + D,
          completedAt: null,
          checklistTotal: 4,
          checklistDone: 1,
          repeats: false,
          checks: [
            { id: 'k1-1', text: 'Шапка й меню', done: true },
            { id: 'k1-2', text: 'Каталог букетів', done: false },
            { id: 'k1-3', text: 'Мобільна версія', done: false },
            { id: 'k1-4', text: 'Показати клієнту', done: false }
          ],
          repeat: null
        },
        {
          ...rec('k2'),
          boardId: 'b1',
          columnId: 'c2',
          title: 'Кошик і оформлення',
          description: '',
          priority: 'none',
          dueAt: T - D,
          completedAt: null,
          checklistTotal: 0,
          checklistDone: 0,
          repeats: true,
          checks: [],
          repeat: { freq: 'weekly', days: [1, 4] }
        },
        {
          ...rec('k3'),
          boardId: 'b1',
          columnId: 'c3',
          title: 'Налаштувати домен',
          description: '',
          priority: 'none',
          dueAt: null,
          completedAt: NOW - D,
          checklistTotal: 0,
          checklistDone: 0,
          repeats: false
        }
      ]
    },
    jobs: {
      applications: [
        {
          ...rec('a1'),
          title: 'Senior Frontend Engineer (React, TypeScript)',
          company: 'Bloom',
          companyId: 'co1',
          status: 'interview',
          appliedAt: T - 6 * D,
          url: 'https://jobs.example/1',
          salaryMin: 4000,
          salaryMax: 5500,
          currency: 'USD',
          format: 'remote',
          location: '',
          contact: 'Олена, рекрутерка',
          followUpAt: null,
          notes: ''
        },
        {
          ...rec('a2'),
          title: 'React Developer',
          company: 'Acme',
          companyId: null,
          status: 'rejected',
          appliedAt: T - 20 * D,
          url: '',
          salaryMin: null,
          salaryMax: null,
          currency: 'USD',
          format: 'office',
          location: 'Київ',
          contact: '',
          followUpAt: null,
          notes: ''
        }
      ],
      stages: [
        {
          id: 's1',
          updatedAt: NOW - D,
          applicationId: 'a1',
          kind: 'technical',
          title: '',
          at: T + 2 * D + 11 * HOUR,
          durationMin: 60,
          deadlineAt: null,
          status: 'planned',
          location: 'https://meet.example/abc-defg-hij',
          interviewers: 'Андрій, тімлід',
          notes: ''
        }
      ],
      companies: [{ id: 'co1', name: 'Bloom' }]
    },
    proposals: {
      platforms: [{ id: 'pl1', name: 'Upwork', color: '#14a800', currency: 'USD' }],
      items: [
        {
          ...rec('p1'),
          platformId: 'pl1',
          jobTitle: 'Shopify store redesign for a flower shop with custom sections',
          jobUrl: 'https://upwork.example/job/1',
          niche: 'Shopify',
          status: 'replied',
          sentAt: T - 2 * D,
          bidType: 'fixed',
          bidAmount: 900,
          clientName: 'Anna',
          clientCountry: 'Німеччина',
          coverLetter: 'Hi Anna!\nI have built 12 Shopify stores…',
          notes: '',
          starred: true
        }
      ]
    },
    redflags: [
      {
        ...rec('f1'),
        title: 'Просить працювати поза платформою',
        signs: 'Пише Telegram у першому повідомленні.',
        action: 'Відмовитись.',
        severity: 3
      }
    ],
    goals: [
      {
        id: 'g1',
        title: '',
        metric: 'proposals',
        period: 'week',
        target: 15,
        current: 6,
        ratio: 0.4,
        currency: 'USD',
        platformName: 'Upwork',
        periodStart: T - 3 * D,
        periodEnd: T + 4 * D - 1
      }
    ],
    portfolio: [
      {
        ...rec('cs1'),
        title: 'Магазин квітів Bloom',
        niche: 'Shopify',
        client: 'Bloom',
        stack: 'Shopify, Liquid',
        url: 'https://bloom.example'
      }
    ]
  }
}
