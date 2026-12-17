/** IMPORT_DEFS of notes, problems, the AI base, companies, portfolio cases and UI components (merged in defs.ts). */

import { z } from 'zod'
import { noteInputSchema } from '../notes'
import { problemInputSchema } from '../problems'
import { CLAUDE_KINDS, claudeInputSchema } from '../claude'
import { COMPANY_SIZES, companyInputSchema, companySizeOf } from '../jobs'
import { caseInputSchema } from '../freelance'
import { COMPONENT_LANGUAGES, PREVIEW_BACKGROUNDS, componentInputSchema } from '../components'
import type { ImportKind, ImportKindDef } from './kinds'
import { arrayPayload } from './payload'
import { titles } from './preview'
import { withImportTags } from './tags'

export type MoreImportKind = Extract<
  ImportKind,
  'note' | 'problem' | 'claude' | 'company' | 'case' | 'component'
>

/**
 * «51-200», «51–200 людей», «5001+» → the bucket (an AI rarely types the en dash); blank → none; a size no bucket
 * matches («201–800», kept in an old record and copied as JSON) stays as written, as in the record.
 */
const companySize = z.preprocess(
  (v) => (typeof v === 'string' ? (companySizeOf(v) ?? v.trim()) : v),
  companyInputSchema.shape.size
)

export const MORE_IMPORT_DEFS: Record<MoreImportKind, ImportKindDef> = {
  note: {
    label: 'нотатки',
    forms: ['нотатка', 'нотатки', 'нотаток'],
    hint: 'Нотатки в Markdown, за потреби — розкладені по теках.',
    schema: arrayPayload(
      noteInputSchema.pick({ title: true, body: true, folder: true }).extend(withImportTags)
    ),
    example: [
      {
        title: 'Як ми робимо code review',
        body: '## Правила\n\n- PR до 400 рядків\n- Відповідь протягом дня',
        folder: 'Процеси',
        tags: ['команда']
      }
    ],
    rules: [
      'body — текст нотатки в Markdown',
      'folder — назва теки (необов’язково, до 100 символів): однакова назва збирає нотатки в одну теку'
    ],
    preview: titles<{ title: string; folder: string }>((n) =>
      n.folder ? `${n.folder} · ${n.title}` : n.title
    )
  },
  problem: {
    label: 'проблеми з рішеннями',
    forms: ['проблема', 'проблеми', 'проблем'],
    hint: 'Проблеми з рішенням і причиною — щоб удруге не шукати.',
    schema: arrayPayload(
      problemInputSchema
        .pick({
          title: true,
          errorText: true,
          cause: true,
          solution: true,
          context: true,
          resolved: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        title: 'Порожнє вікно після збірки Electron',
        errorText: 'Uncaught Error: Invalid hook call',
        cause: 'Дві копії React у бандлі',
        solution: 'Прибрати дубль через `resolve.dedupe: ["react"]` у конфігу Vite',
        context: 'Electron, Vite',
        resolved: true,
        tags: ['Electron']
      }
    ],
    rules: [
      'title — сама проблема, solution — рішення в Markdown (головне), cause — чому так (необов’язково)',
      'errorText — текст помилки як є (повідомлення, стек), необов’язково',
      'context — де саме: стек чи область («Vite», «Electron», «iOS Safari»), до 300 символів',
      'resolved: true — вирішено (за замовчуванням), false — ще шукаєте рішення'
    ],
    preview: titles<{ title: string }>((f) => f.title)
  },
  claude: {
    label: 'записи ШІ-бази',
    forms: ['запис', 'записи', 'записів'],
    hint: 'Промти, скіли, плагіни, гайди, гілки й нотатки про роботу з ШІ.',
    schema: arrayPayload(
      claudeInputSchema
        .pick({ kind: true, title: true, summary: true, content: true, url: true, works: true })
        .extend(withImportTags)
    ),
    example: [
      {
        kind: 'prompt',
        title: 'Рев’ю React-компонента',
        summary: 'Шукає зайві ререндери й проблеми доступності',
        content: 'Ти досвідчений React-розробник. Переглянь компонент нижче…',
        works: true,
        tags: ['React']
      },
      {
        kind: 'plugin',
        title: 'Context7',
        summary: 'Актуальна документація бібліотек для агента',
        url: 'https://github.com/upstash/context7'
      }
    ],
    rules: [
      `kind: ${CLAUDE_KINDS.join(' | ')} (нотатка, гілка, скіл, плагін, гайд, промт)`,
      'summary — коротко, про що це (до 1000 символів); content — Markdown, у промту — сам текст промту',
      'url — повне посилання з https:// (необов’язково); works: true — промт, що спрацював'
    ],
    preview: titles<{ title: string }>((c) => c.title)
  },
  company: {
    label: 'компанії',
    forms: ['компанія', 'компанії', 'компаній'],
    hint: 'Компанії зі стеком, розміром, контактами й нотатками; ті, що вже є у Vault, пропускаються.',
    schema: arrayPayload(
      companyInputSchema
        .pick({
          name: true,
          website: true,
          reviewsUrl: true,
          stack: true,
          location: true,
          contacts: true,
          notes: true,
          rating: true
        })
        .extend({ size: companySize, ...withImportTags })
    ),
    example: [
      {
        name: 'Grammarly',
        website: 'https://www.grammarly.com',
        reviewsUrl: 'https://jobs.dou.ua/companies/grammarly/reviews/',
        stack: 'React, TypeScript, Java',
        size: '501–1000',
        location: 'Київ, віддалено',
        contacts: 'HR: Олена, @olena_hr',
        notes: 'Кілька етапів співбесід, є тестове',
        rating: 4,
        tags: ['продукт']
      }
    ],
    rules: [
      'name — назва компанії; компанія з такою самою назвою (без огляду на регістр) пропускається',
      `size — кількість людей: ${COMPANY_SIZES.join(' | ')} або порожньо (інше значення збережеться як текст)`,
      'website і reviewsUrl (відгуки працівників: DOU, Glassdoor) — повні посилання з https://',
      'rating — ваше враження 0–5'
    ],
    preview: titles<{ name: string }>((c) => c.name)
  },
  case: {
    label: 'кейси портфоліо',
    forms: ['кейс', 'кейси', 'кейсів'],
    hint: 'Кейси з завданням, результатом і текстом англійською; обкладинку додайте в кейсі після імпорту.',
    schema: arrayPayload(
      caseInputSchema
        .pick({
          title: true,
          niche: true,
          client: true,
          problem: true,
          whatDone: true,
          result: true,
          stack: true,
          url: true,
          textEn: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        title: 'Shopify-магазин косметики',
        niche: 'Shopify-магазин',
        client: 'Бренд косметики, США',
        problem: 'Повільний сайт і низька конверсія з мобільних',
        whatDone: '- Переписав тему на Hydrogen\n- Зменшив LCP з 4,1 до 1,6 с',
        result: '+28% конверсії за місяць',
        stack: 'Shopify, Hydrogen, React',
        url: 'https://example.com',
        textEn: 'Rebuilt a cosmetics store on Shopify Hydrogen: LCP 4.1s → 1.6s, +28% conversion.',
        tags: ['Shopify']
      }
    ],
    rules: [
      'niche — тип завдання коротко («Shopify-магазин», «Лендинг»), до 100 символів',
      'problem — завдання клієнта, whatDone — що зроблено (Markdown), result — результат, з цифрами, якщо є',
      'textEn — готовий текст кейсу англійською для профілю на платформі (до 5000 символів)',
      'зображень у JSON немає: обкладинку додають у кейсі після імпорту'
    ],
    preview: titles<{ title: string }>((c) => c.title)
  },
  component: {
    label: 'компоненти',
    forms: ['компонент', 'компоненти', 'компонентів'],
    hint: 'Компоненти інтерфейсу з кодом для живого прев’ю; скриншот додайте в компоненті після імпорту.',
    schema: arrayPayload(
      componentInputSchema
        .pick({
          title: true,
          description: true,
          code: true,
          language: true,
          sourceUrl: true,
          previewBg: true
        })
        .extend(withImportTags)
    ),
    example: [
      {
        title: 'Кнопка з лічильником',
        description: 'Лічильник кліків на useState',
        language: 'tsx',
        code: "import { useState } from 'react'\n\nexport default function Counter() {\n  const [n, setN] = useState(0)\n  return <button onClick={() => setN(n + 1)}>Клікнуто {n}</button>\n}",
        sourceUrl: 'https://ui.shadcn.com/docs/components/button',
        previewBg: 'light',
        tags: ['React']
      }
    ],
    rules: [
      `language: ${COMPONENT_LANGUAGES.join(' | ')}; code — повний код компонента (tsx/jsx — з export default, html — розмітка); стилі — класи Tailwind`,
      'імпорти в коді — лише react, lucide-react, clsx, tailwind-merge, class-variance-authority і cn з @/lib/utils',
      `previewBg — тло прев’ю: ${PREVIEW_BACKGROUNDS.join(' | ')}`,
      'sourceUrl — повне посилання з https:// на джерело (необов’язково)',
      'зображень у JSON немає: скриншот додають у компоненті після імпорту'
    ],
    preview: titles<{ title: string }>((c) => c.title)
  }
}
