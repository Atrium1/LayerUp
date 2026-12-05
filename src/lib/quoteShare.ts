import { jsPDF } from 'jspdf'
import type { QuoteBreakdown } from '../types'
import { formatTry } from './costing'

export function buildWhatsAppQuoteText(opts: {
  productName: string
  quote: QuoteBreakdown
  deliveryEstimate?: string
  customerName?: string
  plateLines?: string[]
}): string {
  const { productName, quote, deliveryEstimate, customerName, plateLines } = opts
  const lines = [
    `Merhaba${customerName ? ` ${customerName}` : ''},`,
    ``,
    `*LayerUp teklif — ${productName}*`,
    `Fiyat: *${formatTry(quote.finalQuote)}*`,
    `Tahmini süre: ${quote.printHours.toFixed(1)} saat`,
    `Filament: ~${quote.filamentBillG.toFixed(0)} g (fire dahil)`,
    deliveryEstimate ? `Teslim önerisi: ${deliveryEstimate}` : null,
    quote.rushApplied ? `Ekspres: +%${Math.round(quote.rushPct * 100)}` : null,
    plateLines && plateLines.length
      ? ['Plate\'ler:', ...plateLines.map((l) => `• ${l}`)].join('\n')
      : null,
    ``,
    `Kalemler:`,
    ...quote.lines.map((l) => `• ${l.label}: ${formatTry(l.amount)}`),
    ``,
    `Onaylarsanız baskıya alıyoruz.`,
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
}) {
  const doc = new jsPDF()
  doc.setFontSize(18)
  doc.text('LayerUp Teklif', 14, 20)
  doc.setFontSize(12)
  doc.text(opts.productName, 14, 30)
  doc.text(`Fiyat: ${formatTry(opts.quote.finalQuote)}`, 14, 40)
  doc.text(`Süre: ${opts.quote.printHours.toFixed(1)} saat`, 14, 48)
  if (opts.deliveryEstimate) {
    doc.text(`Teslim: ${opts.deliveryEstimate}`, 14, 56)
  }
  let y = 70
  doc.text('Maliyet dökümü:', 14, y)
  y += 8
  for (const line of opts.quote.lines) {
    doc.text(`${line.label}: ${formatTry(line.amount)}`, 18, y)
    y += 7
  }
  doc.save(`layerup-teklif-${opts.productName.replace(/\s+/g, '-')}.pdf`)
}
