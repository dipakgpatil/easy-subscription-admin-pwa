import type { DispatchIncident } from '../../lib/types'

type IncidentText = Pick<DispatchIncident, 'incident_type' | 'parent_wo_no' | 'title' | 'details'>

/**
 * Merchant-delay incidents were titled with the kitchen's internal ticket ("order #178"),
 * which is not the number the customer, kitchen or rider know. Rebuild that title from the
 * customer's order number so stored incidents read correctly too.
 */
export function incidentTitle(incident: IncidentText): string {
  if (incident.incident_type.startsWith('MERCHANT_NO_RESPONSE')) {
    return `Kitchen has not accepted order #${incident.parent_wo_no}`
  }
  if (isDeclineIncident(incident)) {
    const kitchen = typeof incident.details?.merchant_name === 'string' ? incident.details.merchant_name : 'A kitchen'
    return `${kitchen} declined order #${incident.parent_wo_no}`
  }
  return incident.title
}

export function isDeclineIncident(incident: Pick<DispatchIncident, 'incident_type'>): boolean {
  return incident.incident_type.startsWith('KITCHEN_DECLINED:')
}

/** The steps the backend lists for a declined order: call the customer, refund, settle the rider. */
export function followUpSteps(incident: Pick<DispatchIncident, 'details'>): string[] {
  const steps = incident.details?.follow_up
  return Array.isArray(steps) ? steps.filter((step): step is string => typeof step === 'string') : []
}

function declineDetail(details: Record<string, unknown>): string {
  const parts: string[] = []
  const reason = typeof details.reason === 'string' ? details.reason : null
  const note = typeof details.note === 'string' && details.note ? ` ("${details.note}")` : ''
  if (reason) parts.push(`Reason: ${reason}${note}`)
  if (typeof details.declined_by === 'string') {
    parts.push(details.acted_by_admin ? `Declined by ${details.declined_by} acting as the kitchen` : `Declined by ${details.declined_by}`)
  }
  if (details.refund_due === true) {
    const wallet = Number(details.wallet_amount ?? 0) > 0 ? ` + ₹${String(details.wallet_amount)} wallet` : ''
    parts.push(`Refund due: ₹${String(details.paid_amount ?? 0)}${wallet} (${String(details.payment_method ?? 'payment')})`)
  } else {
    parts.push('No refund due: nothing was paid')
  }
  const riders = Array.isArray(details.riders) ? details.riders.filter((name) => typeof name === 'string') : []
  if (riders.length > 0) parts.push(`Rider to settle: ${riders.join(', ')}`)
  return parts.join(' | ')
}

/** Detail keys with their own wording; null hides a key the card already shows. */
const DETAIL_TEXT: Record<string, (value: unknown) => string | null> = {
  parent_wo_no: () => null,
  service_zone_code: () => null,
  merchant_wo_no: (value) => `kitchen ticket ${String(value)}`,
  merchant_uid: (value) => `merchant ${String(value)}`,
}

export function incidentDetail(incident: IncidentText): string {
  if (isDeclineIncident(incident)) {
    return declineDetail(incident.details ?? {})
  }
  return Object.entries(incident.details ?? {})
    .map(([key, value]) => (DETAIL_TEXT[key] ? DETAIL_TEXT[key](value) : `${key.replaceAll('_', ' ')}: ${String(value)}`))
    .filter((text): text is string => Boolean(text))
    .join(' | ')
}
