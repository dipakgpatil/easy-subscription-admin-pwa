import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, CircleAlert, LoaderCircle, Lock, RefreshCw, RotateCcw, Send } from 'lucide-react'

import { closeSupportTicket, getSupportTicket, replyToSupportTicket, reopenSupportTicket } from '../../lib/api'
import { ContactAction } from '../../lib/ContactAction'
import { badgeTone, formatDateTime, formatMoney } from '../../lib/format'
import type { AdminSupportMessage, AdminSupportTicketDetail } from '../../lib/types'
import { firstReplyDeadline, statusLabel, statusTone, waitingLine } from './supportUtils'

const MESSAGE_MAX = 2000
const NOTE_MAX = 1000
const REFRESH_MS = 30_000

type Props = {
  token: string
  ticketId: number
  onBack: () => void
  onOpenOrder: (orderNo: number) => void
  /** Called after a reply, close or reopen, so the queue counts can be refreshed. */
  onChanged: () => void
}

/** One ticket: who raised it, the linked order, the thread, and the reply, close and reopen actions. */
export default function TicketWorkspace({ token, ticketId, onBack, onOpenOrder, onChanged }: Props) {
  const [ticket, setTicket] = useState<AdminSupportTicketDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [busy, setBusy] = useState<'reply' | 'close' | 'reopen' | null>(null)
  const [reply, setReply] = useState('')
  const [closing, setClosing] = useState(false)
  const [note, setNote] = useState('')
  const threadEnd = useRef<HTMLDivElement | null>(null)
  const messageCount = useRef(0)

  const show = useCallback((next: AdminSupportTicketDetail) => {
    setTicket(next)
    setError(null)
    // Bring a new message into view; leave the page alone when nothing was added.
    if (next.messages.length !== messageCount.current) {
      messageCount.current = next.messages.length
      window.requestAnimationFrame(() => threadEnd.current?.scrollIntoView({ block: 'nearest' }))
    }
  }, [])

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setRefreshing(true)
      try {
        show(await getSupportTicket(token, ticketId))
      } catch (reason) {
        // A failed background refresh keeps the thread that is already on screen.
        if (!quiet) setError(reason instanceof Error ? reason.message : 'Unable to load the ticket.')
      } finally {
        if (!quiet) setRefreshing(false)
      }
    },
    [show, ticketId, token],
  )

  useEffect(() => {
    void load()
  }, [load])

  // The customer may write again while this is open; polling is how that arrives.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && busy === null) void load(true)
    }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [busy, load])

  async function act(kind: 'reply' | 'close' | 'reopen', run: () => Promise<AdminSupportTicketDetail>, done: () => void) {
    setBusy(kind)
    setError(null)
    try {
      show(await run())
      done()
      onChanged()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That did not go through. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  if (!ticket) {
    return (
      <section className="panel">
        <button className="ghost-button merchant-back" type="button" onClick={onBack}><ArrowLeft size={16} /> All tickets</button>
        {error ? <p className="error-banner">{error}</p> : <p className="muted-line"><LoaderCircle className="is-spinning" size={16} /> Loading ticket…</p>}
      </section>
    )
  }

  const closed = ticket.status === 'CLOSED'
  const deadline = firstReplyDeadline(ticket)
  const replyText = reply.trim()
  const noteText = note.trim()
  const order = ticket.order

  return (
    <section className="order-ws">
      <header className="panel order-ws-header">
        <div className="order-ws-topline">
          <button className="ghost-button merchant-back" type="button" onClick={onBack}><ArrowLeft size={16} /> All tickets</button>
          <button className="ghost-button merchant-icon-button" type="button" onClick={() => void load()} disabled={refreshing} aria-label="Refresh ticket">
            <RefreshCw className={refreshing ? 'is-spinning' : undefined} size={17} />
          </button>
        </div>
        <div className="order-ws-title">
          <h2>{ticket.reference}</h2>
          <span className={`badge ${statusTone(ticket.status)}`}>{statusLabel(ticket.status)}</span>
          {ticket.response_overdue ? <span className="badge is-danger"><CircleAlert size={12} /> Overdue</span> : null}
        </div>
        <dl className="support-facts">
          <div>
            <dt>Customer</dt>
            <dd>
              <strong>{ticket.customer.name ?? 'Customer'}</strong>
              {ticket.customer.email_address ? <span className="muted-line">{ticket.customer.email_address}</span> : null}
              <ContactAction label="customer" mobileNo={ticket.customer.mobile_no} />
            </dd>
          </div>
          <div>
            <dt>Complaint</dt>
            <dd>
              <strong>{ticket.complaint_type_label}</strong>
              <span className="muted-line">Raised {formatDateTime(ticket.created_at)}</span>
              <span className="muted-line">{waitingLine(ticket)}{deadline ? ` · ${deadline}` : ''}</span>
            </dd>
          </div>
          <div>
            <dt>Order</dt>
            <dd>
              {order ? (
                <>
                  <button className="link-button" type="button" onClick={() => onOpenOrder(order.order_no)}>Open order #{order.order_no}</button>
                  <span className={`badge ${badgeTone(order.order_status)}`}>{order.order_status.replaceAll('_', ' ')}</span>
                  <span className="muted-line">
                    {[
                      order.placed_at ? `Placed ${formatDateTime(order.placed_at)}` : null,
                      order.payment_amount ? formatMoney(order.payment_amount) : null,
                      [order.payment_method_type, order.payment_status].filter(Boolean).join(' ').toLowerCase() || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </>
              ) : (
                <span className="muted-line">No order attached</span>
              )}
            </dd>
          </div>
        </dl>
      </header>

      {error ? <p className="error-banner">{error}</p> : null}

      <section className="panel">
        <p className="section-kicker">Conversation</p>
        <div className="support-thread">
          {ticket.messages.map((message) => (
            <ThreadEntry key={message.id} message={message} />
          ))}
          <div ref={threadEnd} />
        </div>
      </section>

      {closed ? (
        <section className="panel support-actions">
          <p className="section-kicker">Closed</p>
          <p className="muted-line">
            Closed {formatDateTime(ticket.closed_at)}{ticket.closed_by ? ` by ${ticket.closed_by}` : ''}. The customer can read the note above but cannot write on this ticket any more;
            they raise a new one. Reopen it if it was closed by mistake or the customer has come back about the same problem.
          </p>
          <div className="support-action-row">
            <button
              className="ghost-button"
              type="button"
              disabled={busy !== null}
              onClick={() => void act('reopen', () => reopenSupportTicket(token, ticket.id), () => undefined)}
            >
              <RotateCcw size={15} /> {busy === 'reopen' ? 'Reopening…' : 'Reopen ticket'}
            </button>
          </div>
        </section>
      ) : (
        <section className="panel support-actions">
          <p className="section-kicker">Reply to the customer</p>
          <label className="support-field">
            <span className="sr-only">Reply</span>
            <textarea
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              rows={4}
              maxLength={MESSAGE_MAX}
              placeholder="Say what happened and what you are doing about it. The customer reads this in the app."
              disabled={busy !== null}
            />
          </label>
          <div className="support-action-row">
            <button
              className="primary-button"
              type="button"
              disabled={busy !== null || replyText.length === 0}
              onClick={() => void act('reply', () => replyToSupportTicket(token, ticket.id, replyText), () => setReply(''))}
            >
              <Send size={15} /> {busy === 'reply' ? 'Sending…' : 'Send reply'}
            </button>
            {!closing ? (
              <button className="ghost-button" type="button" disabled={busy !== null} onClick={() => setClosing(true)}>
                <Lock size={15} /> Close ticket…
              </button>
            ) : null}
            <span className="muted-line">{reply.length > MESSAGE_MAX - 200 ? `${MESSAGE_MAX - reply.length} characters left` : ''}</span>
          </div>

          {closing ? (
            <div className="support-close-box">
              <strong>Close this ticket</strong>
              <p className="muted-line">
                Write what was done. The customer sees this note on the closed ticket and can no longer reply to it. Closing does not refund:
                {order ? ' make any refund first from the order’s Customer & payment section.' : ' make any refund first.'}
              </p>
              <label className="support-field">
                <span className="sr-only">Resolution note</span>
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  maxLength={NOTE_MAX}
                  placeholder="e.g. Refunded ₹120 for the missing roll to your UPI. Sorry again."
                  disabled={busy !== null}
                />
              </label>
              <div className="support-action-row">
                <button
                  className="danger-button"
                  type="button"
                  disabled={busy !== null || noteText.length < 3}
                  onClick={() =>
                    void act('close', () => closeSupportTicket(token, ticket.id, noteText), () => {
                      setNote('')
                      setClosing(false)
                    })
                  }
                >
                  <Lock size={15} /> {busy === 'close' ? 'Closing…' : 'Close ticket'}
                </button>
                <button className="ghost-button" type="button" disabled={busy !== null} onClick={() => setClosing(false)}>Keep it open</button>
              </div>
            </div>
          ) : null}
        </section>
      )}
    </section>
  )
}

function ThreadEntry({ message }: { message: AdminSupportMessage }) {
  const when = formatDateTime(message.created_at)
  if (message.kind === 'REOPENED') {
    return <p className="support-event">Reopened by {message.author_name ?? 'Cravix'} · {when}</p>
  }
  if (message.kind === 'CLOSED') {
    return (
      <div className="support-message is-closing">
        <span className="support-message-meta"><Lock size={13} aria-hidden="true" /> Closed by {message.author_name ?? 'Cravix'} · {when}</span>
        <p>{message.body}</p>
      </div>
    )
  }
  const staff = message.author === 'CRAVIX'
  return (
    <div className={staff ? 'support-message is-staff' : 'support-message is-customer'}>
      <span className="support-message-meta">{staff ? `${message.author_name ?? 'Cravix'} (Cravix)` : message.author_name ?? 'Customer'} · {when}</span>
      <p>{message.body}</p>
    </div>
  )
}
