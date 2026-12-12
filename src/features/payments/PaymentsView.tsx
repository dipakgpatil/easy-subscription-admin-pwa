import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

import { getPaymentExceptions } from '../../lib/api'
import type { PaymentExceptionsResult } from '../../lib/types'
import PaymentPanel from '../orders/PaymentPanel'

type Props = { token: string; onOpenOrder?: (orderNo: number) => void }

const EMPTY: PaymentExceptionsResult = { items: [], total: 0 }

const KIND_LABEL: Record<string, string> = {
  STUCK_ATTEMPT: 'Stuck attempt',
  DISPUTED: 'Dispute',
  FAILED_REFUND: 'Refund failed',
  MANUAL_REFUND: 'Refund by hand',
  EVENT_ERROR: 'Provider event not applied',
  DEAD_OUTBOX: 'Retry gave up',
  PAY_LATER_OVERDUE: 'Handed over unpaid',
}

function when(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

/** The payments exceptions queue plus a lookup for any payment by id. */
export default function PaymentsView({ token, onOpenOrder }: Props) {
  const [result, setResult] = useState<PaymentExceptionsResult>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lookup, setLookup] = useState('')
  const [openPaymentId, setOpenPaymentId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setResult(await getPaymentExceptions(token))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load payment exceptions')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section className="view-stack">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="section-kicker">Needs a person</p>
            <h3>{result.total} payment exception{result.total === 1 ? '' : 's'}</h3>
          </div>
          <button className="ghost-button" type="button" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} /> {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
        {error ? <p className="error-banner">{error}</p> : null}
        {result.items.length === 0 && !loading ? <p className="muted">Nothing is waiting. Captured payments have orders, refunds went through, and every provider event was applied.</p> : null}
        {result.items.length > 0 ? (
          <table className="compact-table">
            <thead><tr><th>Kind</th><th>Reference</th><th>Payment</th><th>Order</th><th>Since</th><th>Detail</th></tr></thead>
            <tbody>
              {result.items.map((item) => (
                <tr key={item.reference}>
                  <td>{KIND_LABEL[item.kind] ?? item.kind}</td>
                  <td><small>{item.reference}</small></td>
                  <td>
                    {item.payment_id ? (
                      <button className="link-button" type="button" onClick={() => setOpenPaymentId(item.payment_id ?? null)}>{item.payment_id}</button>
                    ) : '—'}
                  </td>
                  <td>
                    {item.order_no ? (
                      onOpenOrder ? <button className="link-button" type="button" onClick={() => onOpenOrder(item.order_no as number)}>#{item.order_no}</button> : `#${item.order_no}`
                    ) : '—'}
                  </td>
                  <td>{when(item.since)}</td>
                  <td>{item.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>

      <section className="panel">
        <p className="section-kicker">Look up a payment</p>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault()
            const id = Number(lookup.trim())
            setOpenPaymentId(Number.isInteger(id) && id > 0 ? id : null)
          }}
        >
          <label>
            Payment id
            <input value={lookup} onChange={(event) => setLookup(event.target.value)} inputMode="numeric" placeholder="e.g. 901" />
          </label>
          <button className="primary-button" type="submit">Open</button>
        </form>
      </section>

      {openPaymentId ? <PaymentPanel token={token} paymentId={openPaymentId} onChanged={() => void load()} /> : null}
    </section>
  )
}
