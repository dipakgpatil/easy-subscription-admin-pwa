import { useCallback, useEffect, useState } from 'react'
import { Download, FileSpreadsheet, LoaderCircle } from 'lucide-react'

import { downloadTaxInvoiceCsv, getTaxInvoiceMonth } from '../../lib/api'
import type { AdminTaxInvoiceMonth } from '../../lib/types'
import { formatMoney } from '../merchants/merchantUtils'

/** India-time month, YYYY-MM: invoices are dated in Indian time. */
function currentMonth(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(new Date())
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}`
}

function sum(values: string[]): number {
  return values.reduce((total, value) => total + Number(value), 0)
}

/** The month's GST invoices for the accountant. Empty until TAX_INVOICES_ENABLED is on. */
export default function TaxInvoicesPanel({ token }: { token: string }) {
  const [month, setMonth] = useState(currentMonth)
  const [data, setData] = useState<AdminTaxInvoiceMonth | null>(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!/^\d{4}-\d{2}$/.test(month)) return
    setLoading(true)
    setError(null)
    try {
      setData(await getTaxInvoiceMonth(token, month))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load invoices.')
    } finally {
      setLoading(false)
    }
  }, [month, token])

  useEffect(() => {
    void load()
  }, [load])

  async function download() {
    setDownloading(true)
    setError(null)
    try {
      const blob = await downloadTaxInvoiceCsv(token, month)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `cravix-gst-invoices-${month}.csv`
      link.click()
      URL.revokeObjectURL(url)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to download invoices.')
    } finally {
      setDownloading(false)
    }
  }

  const invoices = data?.invoices ?? []
  const own = invoices.filter((invoice) => invoice.supply_type === 'OWN_SUPPLY')
  const eco = invoices.filter((invoice) => invoice.supply_type === 'ECO_SECTION_9_5')
  const tax = (list: typeof invoices) => sum(list.flatMap((invoice) => [invoice.cgst_amount, invoice.sgst_amount]))

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <p className="section-kicker"><FileSpreadsheet size={14} /> GST invoices</p>
          <h2>Invoices issued in a month</h2>
        </div>
        <div className="merchant-form-actions">
          <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} aria-label="Month" />
          <button className="primary-button" type="button" onClick={() => void download()} disabled={downloading || invoices.length === 0}>
            {downloading ? <LoaderCircle className="is-spinning" size={16} /> : <Download size={16} />} CSV for the accountant
          </button>
        </div>
      </div>
      <p className="muted-line">
        Issued when an order completes, only while <code>TAX_INVOICES_ENABLED</code> is on and only for orders charged GST.
        CRX invoices are Cravix's own sales (own kitchens, resold dishes, delivery and platform fees); ECO invoices are
        partner restaurants' food, on which Cravix pays the GST under section 9(5).
      </p>
      {error ? <p className="error-banner">{error}</p> : null}
      {loading && !data ? <p className="muted-line"><LoaderCircle className="is-spinning" size={16} /> Loading…</p> : null}
      {data ? (
        <ul className="charges-bill">
          <li><span>Cravix own sales (CRX)</span><span className="charges-amount">{own.length} · GST {formatMoney(tax(own))}</span></li>
          <li><span>Restaurant sales, section 9(5) (ECO)</span><span className="charges-amount">{eco.length} · GST {formatMoney(tax(eco))}</span></li>
          <li>
            <span>
              Completed orders charged GST with no invoice
              {data.orders_missing_invoice.length ? <small>{data.orders_missing_invoice.slice(0, 20).join(', ')}{data.orders_missing_invoice.length > 20 ? '…' : ''}</small> : null}
            </span>
            <span className="charges-amount">{data.orders_missing_invoice.length}</span>
          </li>
        </ul>
      ) : null}
    </section>
  )
}
