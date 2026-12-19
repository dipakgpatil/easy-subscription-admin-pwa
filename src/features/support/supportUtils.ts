import type { AdminSupportTicketListItem, SupportTicketStatus } from '../../lib/types'

/** What a status means for the person working the queue. */
export function statusLabel(status: SupportTicketStatus): string {
  switch (status) {
    case 'OPEN':
      return 'Needs reply'
    case 'ANSWERED':
      return 'Replied'
    default:
      return 'Closed'
  }
}

export function statusTone(status: SupportTicketStatus): string {
  switch (status) {
    case 'OPEN':
      return 'is-warning'
    case 'ANSWERED':
      return 'is-info'
    default:
      return 'is-neutral'
  }
}

/** "3 h 10 min", "2 days": how long ago something happened. */
export function ageSince(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const minutes = Math.max(0, Math.floor((now - then) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'}`
}

/** The line under a ticket's number: how long the customer has waited, or when it last moved. */
export function waitingLine(ticket: AdminSupportTicketListItem, now = Date.now()): string {
  if (ticket.status === 'OPEN') {
    const waited = ageSince(ticket.awaiting_reply_since ?? ticket.created_at, now)
    return waited === 'just now' ? 'Waiting since just now' : `Waiting ${waited}`
  }
  if (ticket.status === 'ANSWERED') {
    const replied = ageSince(ticket.last_message_at, now)
    return replied === 'just now' ? 'Replied just now' : `Replied ${replied} ago`
  }
  const closed = ageSince(ticket.closed_at, now)
  return closed === 'just now' ? 'Closed just now' : `Closed ${closed} ago`
}

/** Time left to send the first reply, or how late it is; null once someone has replied. */
export function firstReplyDeadline(ticket: AdminSupportTicketListItem, now = Date.now()): string | null {
  if (ticket.status !== 'OPEN' || ticket.first_staff_reply_at || !ticket.response_due_at) return null
  const due = new Date(ticket.response_due_at).getTime()
  if (Number.isNaN(due)) return null
  const minutes = Math.floor(Math.abs(due - now) / 60000)
  const hours = Math.floor(minutes / 60)
  const span = hours >= 1 ? `${hours} h` : `${Math.max(minutes, 1)} min`
  return due < now ? `First reply overdue by ${span}` : `First reply due in ${span}`
}

/** Mirrors the backend's rule so the form can refuse an obviously wrong number before saving. */
export function phoneProblem(raw: string): string | null {
  const text = raw.trim()
  if (!text) return null
  if (/[^\d+\s\-().]/.test(text) || (text.includes('+') && !text.startsWith('+')) || text.split('+').length > 2) {
    return 'Use digits only.'
  }
  const digits = text.replace(/\D/g, '')
  if (text.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? null : 'That number does not look complete.'
  if (digits.length === 10 || (digits.length === 11 && digits.startsWith('0')) || (digits.length === 12 && digits.startsWith('91'))) {
    return null
  }
  return 'Enter a 10-digit number, or a full number starting with + and the country code.'
}
