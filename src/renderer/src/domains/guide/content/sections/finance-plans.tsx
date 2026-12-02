import { Target } from 'lucide-react'
import type { GuideSection } from '../../model/types'
import { financePlansBasics } from './finance-plans-basics'
import { financePlansFacts } from './finance-plans-facts'
import { financePlansExamples } from './finance-plans-examples'

export const financePlansSection: GuideSection = {
  id: 'finance-plans',
  title: 'Фінплани',
  icon: Target,
  route: '/finance/plans',
  body: (
    <>
      {financePlansBasics}
      {financePlansFacts}
      {financePlansExamples}
    </>
  )
}
