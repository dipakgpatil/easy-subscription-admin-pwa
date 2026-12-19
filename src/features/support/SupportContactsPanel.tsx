import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { getSupportSettings, updateSupportSettings } from '../../lib/api'
import { formatDateTime } from '../../lib/format'
import type { AdminSupportSettings } from '../../lib/types'
import { phoneProblem } from './supportUtils'

type Props = { token: string }

/** The two numbers (and call hours) the customer app's Help & support screen offers to dial. */
export default function SupportContactsPanel({ token }: Props) {
  const [settings, setSettings] = useState<AdminSupportSettings | null>(null)
  const [primary, setPrimary] = useState('')
  const [secondary, setSecondary] = useState('')
  const [hours, setHours] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const apply = useCallback((next: AdminSupportSettings) => {
    setSettings(next)
    setPrimary(next.phone_primary ?? '')
    setSecondary(next.phone_secondary ?? '')
    setHours(next.call_hours ?? '')
  }, [])

  useEffect(() => {
    let cancelled = false
    getSupportSettings(token)
      .then((next) => {
        if (!cancelled) apply(next)
      })
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Unable to load the support numbers.')
      })
    return () => {
      cancelled = true
    }
  }, [apply, token])

  const primaryProblem = phoneProblem(primary)
  const secondaryProblem = phoneProblem(secondary)
  const changed =
    settings !== null &&
    (primary.trim() !== (settings.phone_primary ?? '') ||
      secondary.trim() !== (settings.phone_secondary ?? '') ||
      hours.trim() !== (settings.call_hours ?? ''))

  async function save(event: FormEvent) {
    event.preventDefault()
    if (primaryProblem || secondaryProblem) return
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      apply(
        await updateSupportSettings(token, {
          phone_primary: primary.trim() || null,
          phone_secondary: secondary.trim() || null,
          call_hours: hours.trim() || null,
        }),
      )
      setSaved(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save the support numbers.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel">
      <p className="section-kicker">Customer app</p>
      <h3>Support numbers customers can call</h3>
      <p className="muted-line">
        Help &amp; support in the app shows up to two numbers a customer taps to dial. With none saved, the app hides its call section.
        Changes reach the app the next time the screen opens; no app release is needed.
      </p>
      {error ? <p className="error-banner">{error}</p> : null}
      <form className="support-contacts-form" onSubmit={(event) => void save(event)}>
        <label>
          First number
          <input
            value={primary}
            onChange={(event) => { setPrimary(event.target.value); setSaved(false) }}
            inputMode="tel"
            autoComplete="off"
            placeholder="10-digit mobile"
            aria-invalid={primaryProblem ? true : undefined}
          />
          {primaryProblem ? <small className="support-field-error">{primaryProblem}</small> : null}
        </label>
        <label>
          Second number
          <input
            value={secondary}
            onChange={(event) => { setSecondary(event.target.value); setSaved(false) }}
            inputMode="tel"
            autoComplete="off"
            placeholder="Optional"
            aria-invalid={secondaryProblem ? true : undefined}
          />
          {secondaryProblem ? <small className="support-field-error">{secondaryProblem}</small> : null}
        </label>
        <label>
          When the lines are answered
          <input
            value={hours}
            onChange={(event) => { setHours(event.target.value); setSaved(false) }}
            maxLength={80}
            placeholder="Optional, e.g. 9 AM to 10 PM"
          />
        </label>
        <button className="primary-button" type="submit" disabled={settings === null || saving || !changed || Boolean(primaryProblem || secondaryProblem)}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
      {settings ? (
        <p className="muted-line">
          {settings.phones.length > 0
            ? `The app shows: ${settings.phones.map((phone) => phone.display).join(' and ')}${settings.call_hours ? ` (${settings.call_hours})` : ''}.`
            : 'No number is saved, so the app shows no call section.'}
          {saved ? ' Saved.' : ''}
          {settings.updated_at ? ` Last changed ${formatDateTime(settings.updated_at)}${settings.updated_by ? ` by ${settings.updated_by}` : ''}.` : ''}
          {` The app promises a reply within ${settings.first_response_hours} hours.`}
          {settings.tickets_enabled ? '' : ' New tickets are switched off (SUPPORT_TICKETS_ENABLED).'}
        </p>
      ) : null}
    </section>
  )
}
