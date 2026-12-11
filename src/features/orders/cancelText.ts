import type { CancelOrderResponse } from '../../lib/types'
import { formatMoney } from '../../lib/format'

/** Statuses the backend accepts for an admin cancel: anything before pickup. */
export const ADMIN_CANCELLABLE = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'ASSIGNED']

export const REASONS: [string, string][] = [
  ['CUSTOMER_REQUEST', 'Customer asked to cancel'],
  ['CUSTOMER_UNREACHABLE', 'Customer unreachable'],
  ['KITCHEN_CLOSED', 'Kitchen closed or declined'],
  ['OUT_OF_STOCK', 'Item out of stock'],
  ['NO_RIDER', 'No rider available'],
  ['WRONG_ADDRESS', 'Address not serviceable'],
  ['OTHER', 'Other'],
]

export function describeCancellation(result: CancelOrderResponse): string {
  const parts = [`Order #${result.order_no} cancelled.`]
  if (result.rider_released) parts.push('The rider has been released.')
  if (result.kitchen_notified) parts.push('The kitchen had started: an ORDER_CANCELLED incident is open under Dispatch for follow-up.')
  if (result.refund) {
    const wallet = Number(result.refund.wallet_amount) > 0 ? ` plus ${formatMoney(result.refund.wallet_amount)} back to the wallet` : ''
    parts.push(`Refund ${result.refund.id} ${result.refund.state_cd.toLowerCase()}: ${formatMoney(result.refund.amount)} via ${result.refund.provider}${wallet}.`)
  } else {
    parts.push('Nothing to refund.')
  }
  return parts.join(' ')
}

