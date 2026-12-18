import type { EntityDescriptor } from '../../core/registry'

type OldDrafts = NonNullable<EntityDescriptor['oldDrafts']>

/**
 * The empty «Нова …» records older versions created in the knowledge sections (before `saveModel: 'auto'`): their
 * default titles and the columns that had to be empty, as the drafts of those versions were told apart. Moved to the
 * trash once after the update (OldDraftSweep).
 */
export const KNOWLEDGE_OLD_DRAFTS = {
  note: {
    titleField: 'title',
    titles: ['Нова нотатка', 'Новая заметка'],
    contentFields: ['body']
  },
  claude: {
    titleField: 'title',
    titles: [
      'Нова нотатка',
      'Нова гілка',
      'Новий скіл',
      'Новий плагін',
      'Новий гайд',
      'Новий промт',
      'Новая заметка',
      'Новая ветка',
      'Новый скил',
      'Новый плагин',
      'Новый гайд',
      'Новый промт'
    ],
    contentFields: ['summary', 'content', 'url']
  },
  snippet: {
    titleField: 'title',
    titles: ['Новий сніпет', 'Новый сниппет'],
    contentFields: ['description', 'code']
  },
  problem: {
    titleField: 'title',
    titles: ['Нова проблема', 'Нова помилка', 'Новая ошибка'],
    contentFields: ['errorText', 'cause', 'solution', 'context']
  },
  library: {
    titleField: 'name',
    titles: ['new-package'],
    contentFields: ['purpose', 'notes', 'npmUrl', 'githubUrl', 'docsUrl', 'installCmd']
  }
} satisfies Record<string, OldDrafts>
