import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, Search, TriangleAlert } from 'lucide-react'

import { getSupportSummary, listSupportTickets } from '../../lib/api'
import type { AdminSupportCounts, AdminSupportTicketList, AdminSupportTicketListItem, SupportTicketFilter } from '../../lib/types'
import SupportContactsPanel from './SupportContactsPanel'
import TicketWorkspace from './TicketWorkspace'
import { statusLabel, statusTone, waitingLine } from './supportUtils'

type Tab = 'ACTIVE' | 'OPEN' | 'CLOSED' | 'ALL'

const TABS: { key: Tab; label: string; count: (counts: AdminSupportCounts) => number }[] = [
  { key: 'ACTIVE', label: 'Open', count: (c) => c.open + c.answered },
  { key: 'OPEN', label: 'Needs reply', count: (c) => c.open },
  { key: 'CLOSED', label: 'Closed', count: (c) => c.closed },
  { key: 'ALL', label: 'All', count: (c) => c.open + c.answered + c.closed },
]

const PAGE_SIZE = 20
const REFRESH_MS = 30_000

type Props = {
  token: string
  /** Opens the linked order in the Orders tab, where refunds are made. */
  onOpenOrder: (orderNo: number) => void
  /** Keeps the navigation badge in step with what this screen just loaded. */
  onCounts: (counts: AdminSupportCounts) => void
}

/** Support tickets: a queue with the customers waiting longest on top, opening into one ticket's thread. */
export default function SupportView({ token, onOpenOrder, onCounts }: Props) {
  const [tab, setTab] = useState<Tab>('ACTIVE')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<AdminSupportTicketList | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [openTicketId, setOpenTicketId] = useState<number | null>(null)
  const deferredQuery = useDeferredValue(query)
  const requestId = useRef(0)

  const load = useCallback(
    async (quiet = false) => {
      const id = ++requestId.current
      if (!quiet) setLoading(true)
      try {
        const next = await listSupportTickets(token, {
          status: tab as SupportTicketFilter,
          query: deferredQuery.trim() || undefined,
          page,
          pageSize: PAGE_SIZE,
        })
        if (id !== requestId.current) return
        setResult(next)
        setError(null)
        setUpdatedAt(new Date())
        // Counts follow the search; only an unfiltered load speaks for the whole queue.
        if (!deferredQuery.trim()) onCounts(next.counts)
      } catch (reason) {
        if (id === requestId.current) setError(reason instanceof Error ? reason.message : 'Unable to load tickets.')
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    },
    [deferredQuery, onCounts, page, tab, token],
  )

  useEffect(() => {
    void load()
  }, [load])

  // Polling is how new tickets and customer replies arrive; only while the list is on screen.
  useEffect(() => {
    if (openTicketId !== null) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true)
    }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load, openTicketId])

  function changeTab(next: Tab) {
    setTab(next)
    setPage(1)
  }

  if (openTicketId !== null) {
    return (
      <TicketWorkspace
        token={token}
        ticketId={openTicketId}
        onOpenOrder={onOpenOrder}
        onChanged={() => {
          // The navigation badge should drop as soon as a ticket is answered or closed.
          getSupportSummary(token).then(onCounts).catch(() => undefined)
        }}
        onBack={() => {
          setOpenTicketId(null)
          void load(true)
        }}
      />
    )
  }

  const counts = result?.counts
  const total = result?.total ?? 0
  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastRow = Math.min(page * PAGE_SIZE, total)
  const searching = Boolean(query.trim())

  return (
    <section className="orders-view">
      <section className="panel orders-toolbar">
        <nav className="ws-tabs" aria-label="Ticket status">
          {TABS.map(({ key, label, count }) => (
            <button
              key={key}
              type="button"
              className={tab === key ? 'merchant-section-tab is-active' : 'merchant-section-tab'}
              onClick={() => changeTab(key)}
            >
              {label}
              {counts ? (
                <span className={key === 'OPEN' && count(counts) > 0 ? 'merchant-count is-alert' : 'merchant-count'}>{count(counts)}</span>
              ) : null}
            </button>
          ))}
        </nav>
        <div className="orders-filters">
          <label className="merchant-search orders-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Ticket number, order #, customer, phone or email"
              aria-label="Search tickets"
            />
          </label>
          <button className="ghost-button merchant-icon-button" type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh tickets">
            <RefreshCw className={loading ? 'is-spinning' : undefined} size={17} />
          </button>
        </div>
        {counts && counts.overdue > 0 ? (
          <p className="support-overdue-note">
            <TriangleAlert size={15} aria-hidden="true" />
            {counts.overdue === 1 ? '1 ticket has' : `${counts.overdue} tickets have`} had no reply inside the time the app promises customers.
          </p>
        ) : null}
      </section>

      {error ? <p className="error-banner">{error}</p> : null}

      <section className="panel orders-table-panel">
        <div className="orders-table">
          <div className="orders-row support-row orders-head" aria-hidden="true">
            <span>Ticket</span>
            <span>Customer</span>
            <span>Complaint</span>
            <span>Order</span>
            <span>Status</span>
          </div>
          {(result?.items ?? []).map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} onOpen={() => setOpenTicketId(ticket.id)} />
          ))}
          {result && result.items.length === 0 ? (
            <div className="orders-empty">
              <strong>{emptyTitle(tab, searching)}</strong>
              <span>{searching ? 'Try a different search.' : emptyHint(tab)}</span>
            </div>
          ) : null}
          {!result && loading ? <p className="muted-line"><LoaderCircle className="is-spinning" size={15} /> Loading tickets…</p> : null}
        </div>
        <footer className="orders-footer">
          <span className="muted-line">
            {total ? `${firstRow}–${lastRow} of ${total}` : 'No tickets'}
            {updatedAt ? ` · Updated ${updatedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}
          </span>
          <div className="orders-pager">
            <button className="ghost-button merchant-icon-button" type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
              <ChevronLeft size={17} />
            </button>
            <button className="ghost-button merchant-icon-button" type="button" disabled={lastRow >= total || loading} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      <SupportContactsPanel token={token} />
    </section>
  )
}

function TicketRow({ ticket, onOpen }: { ticket: AdminSupportTicketListItem; onOpen: () => void }) {
  return (
    <button type="button" className="orders-row support-row" onClick={onOpen} aria-label={`Open ticket ${ticket.reference}`}>
      <span className="orders-cell-order">
        <strong>{ticket.reference}</strong>
        <span className="muted-line">{waitingLine(ticket)}</span>
      </span>
      <span className="orders-cell-stack">
        <strong>{ticket.customer.name ?? 'Customer'}</strong>
        <span className="muted-line">{ticket.customer.mobile_no ?? ticket.customer.email_address ?? 'No contact on file'}</span>
      </span>
      <span className="orders-cell-stack">
        <span>{ticket.complaint_type_label}</span>
        <span className="muted-line">{ticket.preview || '—'}</span>
      </span>
      <span className="orders-cell-stack">
        <span>{ticket.order_no ? `#${ticket.order_no}` : '—'}</span>
      </span>
      <span className="orders-cell-status">
        <span className={`badge ${statusTone(ticket.status)}`}>{statusLabel(ticket.status)}</span>
        {ticket.response_overdue ? <span className="badge is-danger orders-flag">Overdue</span> : null}
      </span>
    </button>
  )
}

function emptyTitle(tab: Tab, searching: boolean): string {
  if (searching) return 'No tickets match'
  switch (tab) {
    case 'ACTIVE':
      return 'No open tickets'
    case 'OPEN':
      return 'Nobody is waiting for a reply'
    case 'CLOSED':
      return 'No closed tickets yet'
    default:
      return 'No tickets yet'
  }
}

function emptyHint(tab: Tab): string {
  switch (tab) {
    case 'ACTIVE':
    case 'OPEN':
      return 'New complaints from the customer app appear here within half a minute.'
    case 'CLOSED':
      return 'Tickets you close are kept here with their resolution notes.'
    default:
      return 'Customers raise tickets from Help & support in the app.'
  }
}
