import { jsPDF } from 'jspdf'
import type { QuoteBreakdown } from '../types'
import { formatTry } from './costing'

export type QuoteShareCopy = {
  hello: (customerName?: string) => string
  title: (product: string) => string
  price: (price: string) => string
  hours: (hours: string) => string
  filament: (grams: string) => string
  delivery?: (date: string) => string
  rush?: (pct: number) => string
  platesHeader: string
  lineItems: string
  closing: string
  pdfTitle: string
  pdfPrice: (price: string) => string
  pdfHours: (hours: string) => string
  pdfDelivery: (date: string) => string
  pdfBreakdown: string
  lineLabel: (key: string) => string
}

export function buildWhatsAppQuoteText(opts: {
  productName: string
  quote: QuoteBreakdown
  deliveryEstimate?: string
  customerName?: string
  plateLines?: string[]
  copy: QuoteShareCopy
}): string {
  const { productName, quote, deliveryEstimate, customerName, plateLines, copy } = opts
  const lines = [
    copy.hello(customerName),
    ``,
    copy.title(productName),
    copy.price(formatTry(quote.finalQuote)),
    copy.hours(quote.printHours.toFixed(1)),
    copy.filament(quote.filamentBillG.toFixed(0)),
    deliveryEstimate && copy.delivery ? copy.delivery(deliveryEstimate) : null,
    quote.rushApplied && copy.rush ? copy.rush(Math.round(quote.rushPct * 100)) : null,
    plateLines && plateLines.length
      ? [copy.platesHeader, ...plateLines.map((l) => `• ${l}`)].join('\n')
      : null,
    ``,
    copy.lineItems,
    ...quote.lines.map((l) => `• ${copy.lineLabel(l.label)}: ${formatTry(l.amount)}`),
    ``,
    copy.closing,
  ].filter(Boolean) as string[]

  return lines.join('\n')
}

export function openWhatsApp(text: string, phone?: string) {
  const q = encodeURIComponent(text)
  const url = phone
    ? `https://wa.me/${phone.replace(/\D/g, '')}?text=${q}`
    : `https://wa.me/?text=${q}`
  window.open(url, '_blank')
}

export async function downloadQuotePdf(opts: {
  productName: string
  quote: QuoteBreakdown
  deliveryEstimate?: string
  copy: QuoteShareCopy
}) {
  const { copy } = opts
  const doc = new jsPDF()
  doc.setFontSize(18)
  doc.text(copy.pdfTitle, 14, 20)
  doc.setFontSize(12)
  doc.text(opts.productName, 14, 30)
  doc.text(copy.pdfPrice(formatTry(opts.quote.finalQuote)), 14, 40)
  doc.text(copy.pdfHours(opts.quote.printHours.toFixed(1)), 14, 48)
  if (opts.deliveryEstimate) {
    doc.text(copy.pdfDelivery(opts.deliveryEstimate), 14, 56)
  }
  let y = 70
  doc.text(copy.pdfBreakdown, 14, y)
  y += 8
  for (const line of opts.quote.lines) {
    doc.text(`${copy.lineLabel(line.label)}: ${formatTry(line.amount)}`, 18, y)
    y += 7
  }
  doc.save(`layerup-quote-${opts.productName.replace(/\s+/g, '-')}.pdf`)
}
