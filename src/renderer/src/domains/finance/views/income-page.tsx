import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Plus } from 'lucide-react'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { Button } from '@/components/ui/button'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { BodySkeleton } from '@/components/common/feedback/page-skeleton'
import { useMonthSectionsReady } from '../hooks/use-month-sections'
import { MonthSwitcher } from '../components/month-switcher'
import { useMonth } from '@/hooks/nav/use-month-param'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { IncomeDialog } from '../components/dialogs/income-dialog'
import { ContractIncomeSection } from '../components/income/contract-income-section'
import { OtherIncomeSection } from '../components/income/other-income-section'
import { RegularIncomeSection } from '../components/income/regular-income-section'
import { type IncomeEdit } from '../model/types'

/**
 * Доходи: contract payments (entered in the contract, net of the platform fee) and other income — regular ones
 * waiting for «Отримано» and one-off entries. One dialog serves every «Додати» and «Змінити» on the page.
 */
export function IncomePage(): ReactElement {
  const [month, setMonth] = useMonth()
  const navigate = useNavigate()
  const dialog = useEditDialog<IncomeEdit>()
  const edit = dialog.editing
  const ready = useMonthSectionsReady('income', month)

  return (
    <Page>
      <PageHeader
        title="Доходи"
        // No subtitle (as on every tab of the hub but over an empty base): a line on some tabs and not on others made
        // the tabs jump by its height. What it said lives in the cards below.
        actions={
          <>
            <MonthSwitcher month={month} onChange={setMonth} />
            <Button variant="soft" onClick={() => navigate('/clients')}>
              До контрактів <ArrowRight />
            </Button>
            {/* The lime button: `N` opens «Новий дохід». */}
            <Button variant="lime" onClick={() => dialog.openWith({ mode: 'once' })}>
              <Plus /> Додати дохід
            </Button>
          </>
        }
      >
        <HubTabs hub="finance" />
      </PageHeader>
      {/* Tabs of the finance hub share the shell key (handle.hub), so only the body fades in on a tab switch. */}
      <PageBody className="animate-page">
        {/* The cards come together, at their real heights: one loading after another pushed the next ones down. */}
        {ready ? (
          <div className="flex flex-col gap-3">
            <RegularIncomeSection month={month} onEdit={dialog.openWith} />
            <OtherIncomeSection month={month} onEdit={dialog.openWith} />
            <ContractIncomeSection month={month} />
          </div>
        ) : (
          <BodySkeleton kind="overview" />
        )}
      </PageBody>
      <IncomeDialog
        key={dialog.key}
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        month={month}
        income={edit && 'income' in edit ? edit.income : null}
        regular={edit && 'regular' in edit ? edit.regular : null}
        initialMode={edit?.mode}
      />
    </Page>
  )
}
