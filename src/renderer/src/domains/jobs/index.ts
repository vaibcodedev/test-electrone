import { defineDomain } from '@/registry/types'

export const manifest = defineDomain({
  id: 'jobs',
  routes: [
    {
      path: 'jobs',
      page: () => import('./views').then((m) => m.JobsOverviewPage),
      handle: { skeleton: 'overview' }
    },
    {
      path: 'jobs/applications',
      page: () => import('./views').then((m) => m.ApplicationsPage),
      handle: { skeleton: 'board' }
    },
    {
      path: 'jobs/interviews',
      page: () => import('./views').then((m) => m.InterviewsPage),
      handle: { skeleton: 'list' }
    },
    {
      path: 'jobs/companies',
      page: () => import('./views').then((m) => m.CompaniesPage),
      handle: { skeleton: 'list', filters: { chips: 0 } }
    },
    {
      path: 'jobs/resumes',
      page: () => import('./views').then((m) => m.ResumesPage),
      handle: { skeleton: 'grid' }
    },
    {
      path: 'jobs/questions',
      page: () => import('./views').then((m) => m.QuestionsPage),
      handle: { skeleton: 'list', filters: { chips: 3, tags: true } }
    },
    {
      path: 'jobs/questions/practice',
      page: () => import('./views').then((m) => m.PracticePage),
      handle: { skeleton: 'focus' }
    },
    {
      path: 'jobs/boards',
      page: () => import('./views').then((m) => m.JobBoardsPage),
      handle: { skeleton: 'list' }
    },
    {
      path: 'jobs/stats',
      page: () => import('./views').then((m) => m.JobStatsPage),
      handle: { skeleton: 'overview' }
    }
  ]
})
