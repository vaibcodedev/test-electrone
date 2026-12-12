import { defineDomain } from '@/registry/types'
import {
  COMPANIES_SKELETON,
  OVERVIEW_SKELETON,
  QUESTIONS_SKELETON,
  STATS_SKELETON
} from './model/skeleton'

export const manifest = defineDomain({
  id: 'jobs',
  routes: [
    {
      path: 'jobs',
      page: () => import('./views').then((m) => m.JobsOverviewPage),
      handle: { skeleton: 'overview', ...OVERVIEW_SKELETON }
    },
    {
      path: 'jobs/applications',
      page: () => import('./views').then((m) => m.ApplicationsPage),
      handle: {
        skeleton: 'board',
        header: { actions: 2 },
        filters: { chips: 0 },
        columns: { width: 260, fill: true }
      }
    },
    {
      path: 'jobs/interviews',
      page: () => import('./views').then((m) => m.InterviewsPage),
      handle: { skeleton: 'list', header: { actions: 1 } }
    },
    {
      path: 'jobs/companies',
      page: () => import('./views').then((m) => m.CompaniesPage),
      handle: { skeleton: 'list', ...COMPANIES_SKELETON }
    },
    {
      path: 'jobs/resumes',
      page: () => import('./views').then((m) => m.ResumesPage),
      handle: { skeleton: 'grid', header: { actions: 2 } }
    },
    {
      path: 'jobs/questions',
      page: () => import('./views').then((m) => m.QuestionsPage),
      handle: { skeleton: 'list', ...QUESTIONS_SKELETON }
    },
    {
      path: 'jobs/questions/practice',
      page: () => import('./views').then((m) => m.PracticePage),
      handle: { skeleton: 'focus' }
    },
    {
      path: 'jobs/boards',
      page: () => import('./views').then((m) => m.JobBoardsPage),
      handle: {
        skeleton: 'overview',
        header: { actions: 1 },
        // Site cards in a column of 896 px.
        blocks: [
          [
            { span: 896, height: 224, then: [224, 224] },
            { span: 229, height: 0 }
          ]
        ]
      }
    },
    {
      path: 'jobs/stats',
      page: () => import('./views').then((m) => m.JobStatsPage),
      handle: { skeleton: 'overview', ...STATS_SKELETON }
    }
  ]
})
