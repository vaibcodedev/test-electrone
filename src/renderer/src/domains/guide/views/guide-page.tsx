import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Settings, Sparkles } from 'lucide-react'
import { useUi } from '@/stores/ui-store'
import { Page, PageHeader } from '@/components/layouts/page'
import { Button } from '@/components/ui/button'
import { FAQ_IDS } from '../content/faq'
import { SECTION_IDS, sections } from '../content/sections'
import { FaqList } from '../components/faq-list'
import { GuideSectionCard } from '../components/guide-section-card'
import { GuideToc } from '../components/guide-toc'
import { useOpenFaq } from '../hooks/use-open-faq'
import { useScrollSpy } from '../hooks/use-scroll-spy'

/** Onboarding / help: everything in one page with a scroll-spy table of contents and an FAQ. */
export function GuidePage(): ReactElement {
  const navigate = useNavigate()
  const openWhatsNew = useUi((s) => s.setWhatsNewOpen)
  const faq = useOpenFaq()
  const { scroller, active, jump } = useScrollSpy({
    sectionIds: SECTION_IDS,
    faqIds: FAQ_IDS,
    openFaq: faq.open
  })

  const list = sections(<FaqList openIds={faq.openIds} setOpen={faq.setOpen} />)

  return (
    <Page>
      <PageHeader
        title="Гайд Vault"
        subtitle="Усе про розділи, гарячі клавіші, де лежать ваші дані, і відповіді на часті питання."
        actions={
          <>
            <Button variant="soft" onClick={() => openWhatsNew(true)}>
              <Sparkles /> Що нового
            </Button>
            <Button variant="soft" onClick={() => navigate('/settings')}>
              <Settings /> Налаштування
            </Button>
          </>
        }
      />
      {/* No bottom padding here: the text scrolls to the panel's edge instead of being cut 32px above it. */}
      <div className="flex min-h-0 flex-1 gap-6 px-8">
        <GuideToc sections={list} active={active} onJump={jump} />
        <div ref={scroller} className="min-w-0 flex-1 overflow-y-auto scroll-smooth pr-2">
          {/* A reading column: on a wide screen the cards were 1900px with half of each empty. */}
          <div className="flex max-w-4xl flex-col gap-3 pb-[40vh]">
            {list.map((s) => (
              <GuideSectionCard key={s.id} section={s} onOpenRoute={(route) => navigate(route)} />
            ))}
          </div>
        </div>
      </div>
    </Page>
  )
}
