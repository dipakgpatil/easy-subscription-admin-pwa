import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, RefreshCw } from 'lucide-react'

/** How a pay-on-delivery order's money changed hands (app/payments/settlement.py). */
const SETTLEMENT_LABEL: Record<string, string> = {
  APP: 'paid in app',
  CASH: 'cash to rider',
  PAY_LATER: 'handed over unpaid',
}

import { getPayment, refundPayment } from '../../lib/api'
import type { AdminPaymentView, RefundView } from '../../lib/types'
import { badgeTone, formatMoney } from '../../lib/format'

type Props = { token: string; paymentId: number; onChanged?: () => void }

const REFUND_REASONS = ['GOODWILL', 'WRONG_ITEM', 'MISSING_ITEM', 'LATE_DELIVERY', 'DUPLICATE_CHARGE', 'ORDER_CANCELLED', 'OTHER']

function when(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function rupees(minor: number): string {
  return formatMoney((minor / 100).toFixed(2))
}

function refundNext(refund: RefundView): string {
  switch (refund.state_cd) {
    case 'REQUESTED':
      return 'Queued for the provider; completes within a minute.'
    case 'PROCESSING':
      return 'Sent to the provider; waiting for its confirmation.'
    case 'MANUAL':
      return 'Cannot be returned automatically (cash or legacy payment). Pay the customer by hand and note it.'
    case 'FAILED':
      return refund.failure_reason ?? 'The provider refused the refund.'
    default:
      return ''
  }
}

/** One payment: provider attempts, refunds so far, and a refund form bounded by what was captured. */
export default function PaymentPanel({ token, paymentId, onChanged }: Props) {
  const [payment, setPayment] = useState<AdminPaymentView | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('GOODWILL')
  const [note, setNote] = useState('')
  const [includeWallet, setIncludeWallet] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setPayment(await getPayment(token, paymentId))
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load this payment.')
    } finally {
      setLoading(false)
    }
  }, [paymentId, token])

  useEffect(() => {
    void load()
  }, [load])

  async function submitRefund(event: React.FormEvent) {
    event.preventDefault()
    if (!payment) return
    const full = amount.trim() === ''
    const label = full ? `the full refundable ${formatMoney(payment.refundable_amount)}` : formatMoney(amount)
    if (!window.confirm(`Refund ${label}${includeWallet && Number(payment.wallet_amount_used) > 0 ? ` plus the ${formatMoney(payment.wallet_amount_used)} wallet balance used` : ''} on payment ${payment.payment_id}? This cannot be undone.`)) return
    setBusy(true)
    setMessage(null)
    try {
      const refund = await refundPayment(token, payment.payment_id, {
        amount: full ? undefined : amount.trim(),
        includeWallet,
        reasonCd: reason,
        note: note.trim() || undefined,
        idempotencyKey: `admin-${payment.payment_id}-${Date.now()}`,
      })
      setMessage(`Refund ${refund.id} recorded as ${refund.state_cd}. ${refundNext(refund)}`)
      setAmount('')
      setNote('')
      await load()
      onChanged?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The refund was not recorded.')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !payment) {
    return <p className="muted"><LoaderCircle size={14} className="spin" /> Loading payment…</p>
  }
  if (!payment) {
    return <p className="error-banner">{error ?? 'Payment not available.'}</p>
  }
  const refundable = Number(payment.refundable_amount)
  const walletLeft = Number(payment.wallet_amount_used) > 0 && !payment.refunds.some((r) => Number(r.wallet_amount) > 0 && r.state_cd !== 'FAILED' && r.state_cd !== 'CANCELLED')

  return (
    <section className="panel">
      <p className="section-kicker">
        Payment {payment.payment_id}
        <button className="ghost-button merchant-icon-button" type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh payment">
          <RefreshCw size={14} />
        </button>
      </p>
      <dl className="order-ws-facts">
        <div><dt>Status</dt><dd><span className={`badge ${badgeTone(payment.payment_status)}`}>{payment.payment_status}</span></dd></div>
        <div><dt>Method</dt><dd>{(payment.payment_method_type ?? 'unknown').toLowerCase()}{payment.settlement_cd ? ` · ${SETTLEMENT_LABEL[payment.settlement_cd] ?? payment.settlement_cd.toLowerCase()}` : ''}</dd></div>
        <div><dt>Collected</dt><dd>{formatMoney(payment.payment_amount)}</dd></div>
        <div><dt>Wallet used</dt><dd>{formatMoney(payment.wallet_amount_used)}</dd></div>
        <div><dt>Refundable</dt><dd>{formatMoney(payment.refundable_amount)}</dd></div>
      </dl>

      {payment.attempts.length > 0 ? (
        <table className="compact-table">
          <thead><tr><th>Attempt</th><th>Provider</th><th>State</th><th>Amount</th><th>Provider ids</th><th>Captured</th></tr></thead>
          <tbody>
            {payment.attempts.map((attempt) => (
              <tr key={attempt.id}>
                <td>{attempt.id}</td>
                <td>{attempt.provider}</td>
                <td><span className={`badge ${badgeTone(attempt.state_cd)}`}>{attempt.state_cd.replaceAll('_', ' ')}</span>{attempt.failure_code ? <small> {attempt.failure_code}</small> : null}</td>
                <td>{rupees(attempt.amount_minor)}</td>
                <td><small>{attempt.provider_order_id ?? '—'}{attempt.provider_payment_id ? ` / ${attempt.provider_payment_id}` : ''}</small></td>
                <td>{when(attempt.captured_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">No provider attempt: cash, wallet or a legacy card payment.</p>
      )}

      {payment.refunds.length > 0 ? (
        <table className="compact-table">
          <thead><tr><th>Refund</th><th>State</th><th>Provider</th><th>Wallet</th><th>Reason</th><th>Requested</th><th>Next</th></tr></thead>
          <tbody>
            {payment.refunds.map((refund) => (
              <tr key={refund.id}>
                <td>{refund.id}</td>
                <td><span className={`badge ${badgeTone(refund.state_cd)}`}>{refund.state_cd}</span></td>
                <td>{formatMoney(refund.amount)} via {refund.provider}</td>
                <td>{formatMoney(refund.wallet_amount)}</td>
                <td>{refund.reason_cd}{refund.note ? <small> — {refund.note}</small> : null}</td>
                <td>{when(refund.requested_at)}</td>
                <td><small>{refundNext(refund)}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {refundable > 0 || walletLeft ? (
        <form className="inline-form" onSubmit={(event) => void submitRefund(event)}>
          <label>
            Amount (₹)
            <input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={refundable > 0 ? `up to ${payment.refundable_amount}` : '0'} inputMode="decimal" pattern="^\\d+(\\.\\d{1,2})?$" />
          </label>
          <label>
            Reason
            <select value={reason} onChange={(event) => setReason(event.target.value)}>
              {REFUND_REASONS.map((code) => <option key={code} value={code}>{code.replaceAll('_', ' ').toLowerCase()}</option>)}
            </select>
          </label>
          <label>
            Note
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={255} placeholder="What was agreed with the customer" />
          </label>
          {walletLeft ? (
            <label className="checkbox">
              <input type="checkbox" checked={includeWallet} onChange={(event) => setIncludeWallet(event.target.checked)} /> Also return the wallet balance used
            </label>
          ) : null}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Recording…' : 'Refund'}</button>
        </form>
      ) : (
        <p className="muted">Nothing left to refund on this payment.</p>
      )}
      {error ? <p className="error-banner">{error}</p> : null}
      {message ? <p className="success-banner">{message}</p> : null}
    </section>
  )
}
