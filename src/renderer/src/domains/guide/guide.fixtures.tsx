import { Lightbulb, NotebookText, Rocket } from 'lucide-react'
import { P, Points, Steps, Tip, Where } from './components/blocks'
import type { Faq, GuideSection } from './model/types'

export const SECTION: GuideSection = {
  id: 'start',
  title: 'Початок роботи',
  icon: Rocket,
  route: '/',
  body: (
    <>
      <P>Vault зберігає все локально: нотатки, сніпети, бібліотеки, закладки й завдання.</P>
      <Where>Меню ліворуч › Головна</Where>
      <Steps
        items={[
          'Створіть запис кнопкою «Додати».',
          'Додайте мітки.',
          'Знайдіть його через Ctrl+K.'
        ]}
      />
      <Points items={['Усе працює без інтернету.', 'Дані лежать у папці користувача.']} />
      <Tip>Натисніть Ctrl+/ , щоб побачити всі гарячі клавіші.</Tip>
    </>
  )
}

export const SECTIONS: GuideSection[] = [
  SECTION,
  { id: 'notes', title: 'Нотатки', icon: NotebookText, route: '/notes', body: <P>Нотатки.</P> },
  { id: 'ideas', title: 'Ідеї', icon: Lightbulb, body: <P>Ідеї.</P> }
]

export const FAQ_ITEM: Faq = {
  id: 'where-data',
  q: 'Де зберігаються мої дані?',
  a: 'У папці Vault поруч із налаштуваннями користувача. Видалення програми їх не чіпає.'
}

export const FAQ_LONG: Faq = {
  id: 'long-question',
  q: 'Дуже довге запитання, яке не вміщується в один рядок і має перенестися на другий, не ламаючи кнопку?',
  a: 'Дуже довга відповідь. '.repeat(30)
}
