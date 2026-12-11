import { useState } from 'react'
import { Ban } from 'lucide-react'

import { cancelOrder } from '../../lib/api'
import type { CancelOrderResponse } from '../../lib/types'
import { ADMIN_CANCELLABLE, REASONS } from './cancelText'

type Props = { token: string; orderNo: number; orderStatus: string; onCancelled: (result: CancelOrderResponse) => void }

export default function CancelOrderControl({ token, orderNo, orderStatus, onCancelled }: Props) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState(REASONS[0][0])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!ADMIN_CANCELLABLE.includes(orderStatus.toUpperCase())) return null

  async function confirm(event: React.FormEvent) {
    event.preventDefault()
    if (!window.confirm(`Cancel order #${orderNo}? Kitchens and the rider are released and any captured payment is refunded. This cannot be undone.`)) return
    setBusy(true)
    setError(null)
    try {
      const result = await cancelOrder(token, orderNo, { reasonCd: reason, note: note.trim() || undefined })
      setOpen(false)
      onCancelled(result)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The order was not cancelled.')
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button className="ghost-button is-danger" type="button" onClick={() => setOpen(true)}>
        <Ban size={14} /> Cancel order
      </button>
    )
  }
  return (
    <form className="inline-form cancel-order-form" onSubmit={(event) => void confirm(event)}>
      <label>
        Reason
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          {REASONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </label>
      <label>
        Note
        <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={255} placeholder="What the customer was told" />
      </label>
      <button className="primary-button is-danger" type="submit" disabled={busy}>{busy ? 'Cancelling…' : 'Confirm cancel'}</button>
      <button className="ghost-button" type="button" onClick={() => setOpen(false)} disabled={busy}>Keep order</button>
      {error ? <p className="error-banner">{error}</p> : null}
    </form>
  )
}
