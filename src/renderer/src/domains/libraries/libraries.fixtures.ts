import { PALETTE } from '@shared/colors'
import type { Library } from '@shared/domain/libraries'
import { DAY, T0 } from '@/lib/storybook/seed-queries'

const base = { createdAt: T0 - 30 * DAY, updatedAt: T0 - DAY, deletedAt: null }

export const LIBRARY: Library = {
  ...base,
  id: 'lib1',
  name: 'framer-motion',
  purpose: 'Анімації переходів і жести для React-інтерфейсів',
  notes: '## Нотатки\n\nДобре працює з `layoutId` для спільних переходів.',
  npmUrl: 'https://www.npmjs.com/package/framer-motion',
  githubUrl: 'https://github.com/motiondivision/motion',
  docsUrl: 'https://motion.dev/docs',
  installCmd: 'npm i framer-motion',
  status: 'used',
  tags: [
    { id: 't1', name: 'Анімації', color: PALETTE[0], createdAt: 1 },
    { id: 't2', name: 'React', color: PALETTE[3], createdAt: 2 }
  ]
}

export const LIBRARY_EMPTY: Library = {
  ...LIBRARY,
  id: 'lib2',
  name: 'zod',
  purpose: '',
  notes: '',
  npmUrl: '',
  githubUrl: '',
  docsUrl: '',
  installCmd: '',
  status: 'want',
  tags: []
}

export const LIBRARY_LONG: Library = {
  ...LIBRARY,
  id: 'lib3',
  name: '@very-long-organisation-name/extremely-long-package-name-for-overflow-check',
  purpose:
    'Дуже довгий опис призначення, який не вміщується в один рядок картки і має бути обрізаний трикрапкою без зламу сітки',
  installCmd:
    'npm install @very-long-organisation-name/extremely-long-package-name-for-overflow-check',
  status: 'testing',
  tags: [
    ...LIBRARY.tags,
    { id: 't3', name: 'Дуже довга назва мітки', color: PALETTE[5], createdAt: 3 },
    { id: 't4', name: 'Четверта', color: null, createdAt: 4 }
  ]
}

export const LIBRARY_DROPPED: Library = {
  ...LIBRARY,
  id: 'lib4',
  name: 'moment',
  status: 'dropped'
}
