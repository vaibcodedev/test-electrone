/** IMPORT_DEFS: one entry per kind (the knowledge-base, jobs and portfolio kinds — defs-more.ts). */

import { z } from 'zod'
import { CHECKLIST_IMPORT_EXAMPLE } from '../checklists'
import { wordInputSchema } from '../english'
import { snippetInputSchema } from '../snippets'
import { redFlagInputSchema, templateInputSchema } from '../freelance'
import { bookmarkInputSchema } from '../bookmarks'
import { libraryInputSchema } from '../libraries'
import type { ImportKind, ImportKindDef } from './kinds'
import {
  arrayPayload,
  checklistPayload,
  ideaItem,
  questionItem,
  type checklistItem
} from './payload'
import { titles } from './preview'
import { withImportTags } from './tags'
import { MORE_IMPORT_DEFS, type MoreImportKind } from './defs-more'

const BASE_DEFS: Record<Exclude<ImportKind, MoreImportKind>, ImportKindDef> = {
  checklist: {
    label: 'шаблон чек-листа',
    forms: ['шаблон', 'шаблони', 'шаблонів'],
    hint: 'Шаблон із розділами й пунктами або кілька шаблонів масивом [ … ].',
    schema: checklistPayload,
    example: CHECKLIST_IMPORT_EXAMPLE,
    rules: [
      '3–8 розділів (sections), у кожному 3–12 коротких пунктів-дій',
      'пункт — рядок або об’єкт { "text", "hint" }',
      'кілька шаблонів — масив таких об’єктів [ { … }, { … } ]'
    ],
    // One template — its sections, as before; several — a line per template.
    preview: (data) => {
      const list = data as z.output<typeof checklistItem>[]
      if (list.length === 1)
        return list[0].sections.map((s) => `${s.title || 'Без розділу'} · ${s.items.length}`)
      return list.map((t) => `${t.title} · ${t.sections.reduce((n, s) => n + s.items.length, 0)}`)
    }
  },
  question: {
    label: 'питання до співбесід',
    forms: ['питання', 'питання', 'питань'],
    hint: 'Питання з вашими відповідями; категорія — technical або група nontechnical.',
    schema: arrayPayload(questionItem),
    example: [
      {
        question: 'Чим useMemo відрізняється від useCallback?',
        answer: 'useMemo кешує значення, useCallback — функцію…',
        group: 'technical',
        topic: 'React',
        difficulty: 2,
        lang: 'uk',
        tags: ['React', 'хуки']
      },
      {
        question: 'Розкажіть про складний проєкт',
        answer: 'Ситуація → дія → результат…',
        group: 'nontechnical',
        category: 'behavioral',
        lang: 'uk'
      }
    ],
    rules: [
      'group: "technical" або "nontechnical"; для нетехнічних можна category: behavioral | company | salary | other',
      'difficulty: 1–3, lang: uk | en | ru, answer — markdown'
    ],
    preview: titles<{ question: string }>((q) => q.question)
  },
  word: {
    label: 'слова для англійської',
    forms: ['слово', 'слова', 'слів'],
    hint: 'Слова й фрази з робочої переписки — одразу потраплять у повторення.',
    schema: arrayPayload(
      wordInputSchema
        .pick({
          term: true,
          translation: true,
          kind: true,
          transcription: true,
          example: true,
          exampleTranslation: true,
          context: true,
          notes: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        term: 'rollout',
        translation: 'викатка',
        kind: 'word',
        example: "We'll do a staged rollout",
        exampleTranslation: 'Зробимо поетапну викатку',
        context: 'Slack',
        tags: ['робота']
      },
      { term: 'on the same page', translation: 'однаково розуміти', kind: 'idiom' }
    ],
    rules: [
      'kind: word | phrase | idiom | term | rule',
      'example — речення англійською, exampleTranslation — його переклад'
    ],
    preview: titles<{ term: string; translation: string }>((w) =>
      w.translation ? `${w.term} — ${w.translation}` : w.term
    )
  },
  snippet: {
    label: 'сніпети',
    forms: ['сніпет', 'сніпети', 'сніпетів'],
    hint: 'Шматки коду з назвою, мовою й описом.',
    schema: arrayPayload(
      snippetInputSchema
        .pick({ title: true, description: true, code: true, language: true })
        .extend(withImportTags)
    ),
    example: [
      {
        title: 'Debounce хук',
        language: 'typescript',
        description: 'Затримка для пошуку',
        code: 'export function useDebounced<T>(value: T, ms = 300) { /* … */ }',
        tags: ['React']
      }
    ],
    rules: [
      'language: typescript | javascript | tsx | graphql | liquid | css | html | json | bash | sql | markdown | text'
    ],
    preview: titles<{ title: string }>((s) => s.title)
  },
  template: {
    label: 'шаблони повідомлень',
    forms: ['шаблон', 'шаблони', 'шаблонів'],
    hint: 'Шаблони відгуків і відповідей клієнтам; {змінні} заповнюються під час копіювання.',
    schema: arrayPayload(
      templateInputSchema
        .pick({
          situation: true,
          purpose: true,
          title: true,
          trigger: true,
          body: true,
          bodyName: true,
          versions: true,
          note: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        situation: 'follow_up',
        purpose: 'freelance',
        title: 'Нагадування через 3 дні',
        trigger: 'Клієнт мовчить після відгуку',
        body: 'Hi {name}, just following up on my proposal…',
        bodyName: 'English',
        versions: [{ name: 'Українська', body: 'Вітаю, {name}! Нагадую про мій відгук…' }],
        note: 'Не частіше раз на тиждень',
        tags: ['Upwork']
      }
    ],
    rules: [
      'situation: proposal | first_message | estimate | tz_questions | revisions | follow_up | small_talk | closing | cover_letter | recruiter | thank_you | other — або своя коротка ситуація українською («Привітання HR»)',
      'purpose (для чого): freelance | jobs | any; без нього — за ситуацією (свої ситуації — any)',
      'body — перша версія тексту, bodyName — її назва (необов’язково); versions — інші версії [{name, body}] (переклади, коротка версія), до 7, назви в шаблоні не повторюються',
      'body — текст повідомлення (зазвичай англійською), note — підказка українською'
    ],
    preview: titles<{ title: string }>((t) => t.title)
  },
  redflag: {
    label: 'червоні прапорці',
    forms: ['прапорець', 'прапорці', 'прапорців'],
    hint: 'Ознаки поганих вакансій і що з ними робити.',
    schema: arrayPayload(
      redFlagInputSchema
        .pick({ title: true, signs: true, action: true, severity: true })
        .extend(withImportTags)
    ),
    example: [
      {
        title: 'Тестове без оплати на тиждень',
        signs: '«Зробіть невеликий проєкт, щоб ми оцінили»',
        action: 'Запропонувати платне тестове або пропустити',
        severity: 3,
        tags: ['тестове']
      }
    ],
    rules: ['severity: 1 — обережно, 2 — серйозно, 3 — критично'],
    preview: titles<{ title: string }>((r) => r.title)
  },
  idea: {
    label: 'ідеї',
    forms: ['ідея', 'ідеї', 'ідей'],
    hint: 'Список ідей з описом.',
    schema: arrayPayload(ideaItem),
    example: [
      {
        title: 'Плагін для Shopify: швидкі прев’ю колекцій',
        body: 'Кеш у KV, маршрут Hydrogen',
        status: 'inbox',
        impact: 2,
        tags: ['Shopify']
      }
    ],
    rules: [
      'status: inbox | thinking | planned | in_progress | done | dropped',
      'impact: 0–3, body (або description) — markdown'
    ],
    preview: titles<{ title: string }>((i) => i.title)
  },
  bookmark: {
    label: 'закладки',
    forms: ['закладка', 'закладки', 'закладок'],
    hint: 'Статті, відео, курси й документація для читання.',
    schema: arrayPayload(
      bookmarkInputSchema
        .pick({
          url: true,
          title: true,
          kind: true,
          description: true,
          reading: true,
          status: true,
          progress: true,
          rating: true,
          notes: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        title: 'Electron Security Checklist',
        url: 'https://www.electronjs.org/docs/latest/tutorial/security',
        kind: 'docs',
        description: 'Офіційний чек-лист безпеки Electron',
        reading: true,
        status: 'in_progress',
        progress: 40,
        rating: 5,
        notes: 'Перевірити CSP',
        tags: ['Electron', 'безпека']
      }
    ],
    rules: [
      'kind: article | video | course | docs | repo | other',
      'url — повне посилання з https://, description — короткий опис сайту',
      'reading: true — «У читанні»; лише для таких: status: queue | in_progress | done | dropped, progress: 0–100 (%), rating: 0–5'
    ],
    preview: titles<{ title: string }>((b) => b.title)
  },
  library: {
    label: 'Бібліотеки',
    forms: ['бібліотека', 'бібліотеки', 'бібліотек'],
    hint: 'Бібліотеки з призначенням, командою встановлення й посиланнями.',
    schema: arrayPayload(
      libraryInputSchema
        .pick({
          name: true,
          purpose: true,
          notes: true,
          npmUrl: true,
          githubUrl: true,
          docsUrl: true,
          installCmd: true,
          status: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        name: 'motion',
        purpose: 'Анімації для React',
        installCmd: 'npm i motion',
        npmUrl: 'https://www.npmjs.com/package/motion',
        githubUrl: 'https://github.com/motiondivision/motion',
        status: 'want',
        tags: ['анімації']
      }
    ],
    rules: ['status: used | favorite | want | testing | dropped', 'посилання — повні, з https://'],
    preview: titles<{ name: string }>((l) => l.name)
  }
}

export const IMPORT_DEFS: Record<ImportKind, ImportKindDef> = { ...BASE_DEFS, ...MORE_IMPORT_DEFS }
