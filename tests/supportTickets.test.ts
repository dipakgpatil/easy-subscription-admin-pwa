import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { AdminSupportTicketListItem } from '../src/lib/types.ts'
import { ageSince, firstReplyDeadline, phoneProblem, statusLabel, waitingLine } from '../src/features/support/supportUtils.ts'

const NOW = Date.parse('2026-12-19T12:00:00Z')

function ticket(overrides: Partial<AdminSupportTicketListItem>): AdminSupportTicketListItem {
  return {
    id: 42,
    reference: 'TKT-00042',
    status: 'OPEN',
    complaint_type: 'ITEM_MISSING_OR_WRONG',
    complaint_type_label: 'Missing or wrong item',
    order_no: 195,
    customer: { user_id: 7, name: 'Shop Per', mobile_no: '9999999999', email_address: 'shopper@gmail.com' },
    created_at: '2026-12-19T09:00:00Z',
    last_message_at: '2026-12-19T09:00:00Z',
    awaiting_reply_since: '2026-12-19T09:00:00Z',
    first_staff_reply_at: null,
    response_due_at: '2026-12-21T09:00:00Z',
    response_overdue: false,
    closed_at: null,
    message_count: 1,
    preview: 'The paneer roll was missing.',
    ...overrides,
  }
}

test('statuses read as what the operator has to do', () => {
  assert.equal(statusLabel('OPEN'), 'Needs reply')
  assert.equal(statusLabel('ANSWERED'), 'Replied')
  assert.equal(statusLabel('CLOSED'), 'Closed')
})

test('age is minutes, then hours, then days', () => {
  assert.equal(ageSince('2026-12-19T11:59:40Z', NOW), 'just now')
  assert.equal(ageSince('2026-12-19T11:15:00Z', NOW), '45 min')
  assert.equal(ageSince('2026-12-19T08:50:00Z', NOW), '3 h 10 min')
  assert.equal(ageSince('2026-12-17T08:00:00Z', NOW), '2 days')
  assert.equal(ageSince(null, NOW), '—')
})

test('an open ticket says how long the customer has waited', () => {
  assert.equal(waitingLine(ticket({}), NOW), 'Waiting 3 h')
  // Later messages from the customer do not reset the wait.
  assert.equal(waitingLine(ticket({ last_message_at: '2026-12-19T11:58:00Z' }), NOW), 'Waiting 3 h')
  assert.equal(waitingLine(ticket({ status: 'ANSWERED', awaiting_reply_since: null, last_message_at: '2026-12-19T11:30:00Z' }), NOW), 'Replied 30 min ago')
  assert.equal(waitingLine(ticket({ status: 'CLOSED', awaiting_reply_since: null, closed_at: '2026-12-18T12:00:00Z' }), NOW), 'Closed 1 day ago')
})

test('the first-reply deadline counts down, then counts how late', () => {
  assert.equal(firstReplyDeadline(ticket({}), NOW), 'First reply due in 45 h')
  assert.equal(firstReplyDeadline(ticket({ response_due_at: '2026-12-19T12:20:00Z' }), NOW), 'First reply due in 20 min')
  assert.equal(firstReplyDeadline(ticket({ response_due_at: '2026-12-19T07:00:00Z', response_overdue: true }), NOW), 'First reply overdue by 5 h')
  // Once a person has replied, or the ticket is not waiting on Cravix, there is no deadline to show.
  assert.equal(firstReplyDeadline(ticket({ first_staff_reply_at: '2026-12-19T10:00:00Z' }), NOW), null)
  assert.equal(firstReplyDeadline(ticket({ status: 'ANSWERED' }), NOW), null)
})

test('support numbers are checked the way the backend checks them', () => {
  for (const good of ['', '9876543210', '98765 43210', '09876543210', '+91 98765-43210', '919876543210', '(020) 2567-8901', '+442079460958']) {
    assert.equal(phoneProblem(good), null, good)
  }
  for (const bad of ['12345', 'call me', '98765x43210', '+1', '98+76543210', '++919876543210']) {
    assert.notEqual(phoneProblem(bad), null, bad)
  }
})
