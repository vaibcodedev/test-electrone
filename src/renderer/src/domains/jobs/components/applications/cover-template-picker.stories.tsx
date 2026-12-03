import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { MessageTemplate } from '@shared/domain/freelance'
import { CoverTemplatePicker } from './cover-template-picker'
import { DETAILS, NOW } from '../jobs.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

const LETTER: MessageTemplate = {
  id: 'tp1',
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
  tags: [],
  situation: 'cover_letter',
  purpose: 'jobs',
  title: 'Супровідний: frontend',
  trigger: '',
  body: 'Вітаю, {name}! Мене зацікавила вакансія в {company}.',
  bodyName: 'Українська',
  versions: [],
  note: '',
  copyCount: 5,
  usedIn: 0,
  replied: 0,
  hired: 0
}
const KEY = ['templates', 'list', { situation: 'cover_letter', purpose: 'jobs' }] as const

const meta = {
  title: 'Domains/Jobs/Applications/CoverTemplatePicker',
  component: CoverTemplatePicker,
  args: { application: DETAILS, patch: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CoverTemplatePicker>

export default meta
type Story = StoryObj<typeof meta>

export const NoTemplates: Story = {}
export const WithTemplates: Story = { decorators: [seeded([[KEY, [LETTER]]])] }
