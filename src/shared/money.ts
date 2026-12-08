/**
 * Money as the UI writes it — one formatter for the renderer and for the texts main builds (calendar and «Огляд
 * тижня» titles, error messages): «15 000,00 грн», «500,00 USD». Display only.
 */
export function fmtMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('uk-UA', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(amount)
  } catch {
    return `${amount.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
  }
}
