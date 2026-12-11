/**
 * «Що нового»: short notes for people, newest release first. Written by hand for every published release that
 * changes something a person notices (tests/unit/whats-new-notes.test.ts checks the shape and the order).
 *
 * How to write: what the person can do now and where, in plain Ukrainian, 1–3 sentences per item; no internal names,
 * no file names, no «виправлено баг у X». The version is the one the release is published as (package.json after
 * `npm run version:beta`): an entry newer than the running build still shows, so a note written before the bump works.
 */
export interface ReleaseNoteItem {
  title: string
  text: string
}

export interface ReleaseNotes {
  /** «0.1.0-beta.94». */
  version: string
  /** yyyy-mm-dd, the day of the release. */
  date: string
  items: readonly ReleaseNoteItem[]
}

export const RELEASE_NOTES: readonly ReleaseNotes[] = [
  {
    version: '0.1.0-beta.96',
    date: '2026-12-11',
    items: [
      {
        title: 'Комісія розстрочки з телефона',
        text: 'Погашення розстрочки, внесене на телефоні, бере щомісячну комісію за свій місяць — навіть якщо Vault отримав його вже в наступному. Як і на комп’ютері, комісія додається лише раз на місяць.'
      }
    ]
  },
  {
    version: '0.1.0-beta.95',
    date: '2026-12-11',
    items: [
      {
        title: 'Регулярні платежі на телефоні',
        text: 'У «Витратах» на телефоні регулярні платежі за будь-який місяць тепер ті самі, що у Vault, а вже оплачені мають позначку «Оплачено» й суму, яку списали.'
      },
      {
        title: 'Чек-листи з телефона',
        text: 'Відмітку, поставлену на телефоні, видно одразу — і тоді, коли Vault уже запустив прогін. Якщо на комп’ютері зняли відмітку пізніше, ніж поставили на телефоні, лишається знята.'
      }
    ]
  },
  {
    version: '0.1.0-beta.94',
    date: '2026-12-11',
    items: [
      {
        title: 'Додавання з телефона',
        text: 'У кожному розділі на телефоні є «Додати»: ідея, нотатка, закладка, витрата чи дохід, погашення боргу, внесок у фінплан, прогін чек-листа з відмітками та інше. Без інтернету запис чекає на телефоні й потрапляє у Vault, щойно той запуститься.'
      },
      {
        title: 'Фільтри на телефоні',
        text: 'Розділи на телефоні мають ті самі фільтри, що й у Vault: статуси, теки, теми, мітки, «Обране», пошук у розділі, місяць у доходах і витратах.'
      },
      {
        title: 'Оновлення без зайвих кроків',
        text: 'Після оновлення Vault показує це вікно один раз і сам оновлює сховище для телефона. Розширення для Chrome оновиться, щойно ви його відкриєте. Якщо щось потрібно зробити вам, на бічній панелі з’явиться «Завершіть оновлення».'
      },
      {
        title: 'Застосунок на телефоні оновлюється сам',
        text: 'Коли виходить нова версія, на телефоні з’являється «Є оновлення» з кнопкою «Перезапустити» — підключення, введений запис і записи, що чекають на Vault, лишаються. Цього разу ще закрийте застосунок на телефоні й відкрийте знову.'
      },
      {
        title: 'Гайд про телефон',
        text: 'У гайді є покрокова інструкція: що зробити після оновлення Vault і як додавати з телефона екран за екраном.'
      }
    ]
  }
]
