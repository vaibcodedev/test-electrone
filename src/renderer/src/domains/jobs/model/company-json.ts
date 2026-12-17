import { companySizeOf, type Company } from '@shared/domain/jobs'
import { tagNames } from '@shared/domain/import'

/**
 * A company in the JSON import's format («Скопіювати як JSON»). Vacancies and questions are other records and
 * stay out. An old free-text size that no bucket matches («201–800») is left empty: the import takes buckets only.
 */
export function companyJson(
  c: Company
): Pick<
  Company,
  | 'name'
  | 'website'
  | 'reviewsUrl'
  | 'stack'
  | 'size'
  | 'location'
  | 'contacts'
  | 'notes'
  | 'rating'
> & { tags?: string[] } {
  return {
    name: c.name,
    website: c.website,
    reviewsUrl: c.reviewsUrl,
    stack: c.stack,
    size: companySizeOf(c.size) ?? '',
    location: c.location,
    contacts: c.contacts,
    notes: c.notes,
    rating: c.rating,
    ...tagNames(c.tags)
  }
}
