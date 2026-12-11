import { useCallback, useEffect, useState } from 'react'
import { BellRing, Crown, LoaderCircle, Trash2, UserPlus } from 'lucide-react'

import { addMerchantMember, getMerchantMembers, removeMerchantMember, updateMerchantMember } from '../../lib/api'
import type { AdminMerchantMember, AdminMerchantProfile, MerchantMemberRole } from '../../lib/types'

type Props = {
  token: string
  merchant: AdminMerchantProfile
  /** Called after any change so the header can refresh the primary email and count. */
  onChanged: () => void
}

const ROLE_LABELS: Record<MerchantMemberRole, string> = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  STAFF: 'Staff',
}

const ROLE_HELP =
  'Staff run orders, stock and opening hours. Managers can also change menu photos and propose new dishes. Owners are managers who own the business.'

type Draft = { email: string; firstName: string; lastName: string; mobile: string; role: MerchantMemberRole }

const EMPTY_DRAFT: Draft = { email: '', firstName: '', lastName: '', mobile: '', role: 'STAFF' }

function formatSeen(value: string | null): string {
  if (!value) return 'Not signed in yet'
  return `Signed in ${new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
}

/** Everyone who can sign in to a kitchen. Every member's phones receive every order alert. */
export default function TeamPanel({ token, merchant, onChanged }: Props) {
  const [members, setMembers] = useState<AdminMerchantMember[] | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setMembers(await getMerchantMembers(token, merchant.merchant_uid))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load the team.')
    }
  }, [merchant.merchant_uid, token])

  useEffect(() => {
    void load()
  }, [load])

  async function run(key: string, action: () => Promise<AdminMerchantMember[]>, success: string) {
    setBusyKey(key)
    setError(null)
    setMessage(null)
    try {
      setMembers(await action())
      setMessage(success)
      onChanged()
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That change could not be saved.')
      return false
    } finally {
      setBusyKey(null)
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault()
    const email = draft.email.trim().toLowerCase()
    const saved = await run(
      'add',
      () =>
        addMerchantMember(token, merchant.merchant_uid, {
          email_address: email,
          first_name: draft.firstName.trim(),
          ...(draft.lastName.trim() ? { last_name: draft.lastName.trim() } : {}),
          ...(draft.mobile.trim() ? { mobile_no: draft.mobile.trim() } : {}),
          role_cd: draft.role,
        }),
      `${email} can now sign in to ${merchant.display_name} with Google. Their phone gets order alerts once they sign in to the merchant app.`,
    )
    if (saved) setDraft(EMPTY_DRAFT)
  }

  function remove(member: AdminMerchantMember) {
    const confirmed = window.confirm(
      `Remove ${member.display_name} (${member.email_address ?? 'no email'}) from ${merchant.display_name}? ` +
        'They are signed out of the kitchen at once and their phones stop receiving its order alerts.',
    )
    if (!confirmed) return
    void run(
      `remove-${member.user_id}`,
      () => removeMerchantMember(token, merchant.merchant_uid, member.user_id),
      `${member.display_name} was removed from the team.`,
    )
  }

  const field = (key: keyof Draft) => ({
    value: draft[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setDraft((current) => ({ ...current, [key]: event.target.value })),
  })

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <p className="section-kicker">Team</p>
          <h2>Who can sign in to {merchant.display_name}</h2>
        </div>
      </div>
      <p className="muted-line">
        Each person signs in to the merchant app with their own Google email. New-order alerts ring on every
        member&apos;s phone until someone accepts or the alert times out (five minutes by default); the order
        stays in the queue. {ROLE_HELP}
      </p>

      {members === null && !error ? (
        <p className="muted-line">
          <LoaderCircle className="is-spinning" size={16} /> Loading…
        </p>
      ) : null}

      {members ? (
        <div className="menu-table" role="table" aria-label="Team members">
          <div className="menu-row team-row menu-head" role="row">
            <span role="columnheader">Person</span>
            <span role="columnheader">Role</span>
            <span role="columnheader">Order alerts</span>
            <span role="columnheader">Last sign-in</span>
            <span role="columnheader" aria-label="Actions" />
          </div>
          {members.map((member) => (
            <div key={member.user_id} className="menu-row team-row" role="row">
              <span className="menu-item" role="cell">
                <span>
                  <strong>
                    {member.display_name}
                    {member.is_primary ? (
                      <span className="badge is-info team-primary">
                        <Crown size={12} /> Primary
                      </span>
                    ) : null}
                  </strong>
                  <small className="muted-line">
                    {member.email_address ?? 'No email'}
                    {member.mobile_no ? ` · ${member.mobile_no}` : ''}
                  </small>
                </span>
              </span>
              <span role="cell">
                <select
                  aria-label={`Role of ${member.display_name}`}
                  value={member.role_cd}
                  disabled={member.is_primary || busyKey !== null}
                  title={member.is_primary ? 'The primary login is always an owner.' : undefined}
                  onChange={(event) =>
                    void run(
                      `role-${member.user_id}`,
                      () =>
                        updateMerchantMember(token, merchant.merchant_uid, member.user_id, {
                          role_cd: event.target.value as MerchantMemberRole,
                        }),
                      `${member.display_name} is now ${ROLE_LABELS[event.target.value as MerchantMemberRole].toLowerCase()}.`,
                    )
                  }
                >
                  {(Object.keys(ROLE_LABELS) as MerchantMemberRole[]).map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </span>
              <span role="cell">
                <span className={`badge ${member.alert_device_count > 0 ? 'is-positive' : 'is-warning'}`}>
                  <BellRing size={12} />{' '}
                  {member.alert_device_count > 0
                    ? `${member.alert_device_count} phone${member.alert_device_count === 1 ? '' : 's'}`
                    : 'No phone yet'}
                </span>
              </span>
              <span role="cell" className="muted-line">
                {formatSeen(member.last_login_at)}
              </span>
              <span role="cell" className="team-actions">
                {!member.is_primary ? (
                  <>
                    <button
                      className="ghost-button"
                      type="button"
                      disabled={busyKey !== null}
                      title="Make this person the kitchen's primary login and contact"
                      onClick={() =>
                        void run(
                          `primary-${member.user_id}`,
                          () =>
                            updateMerchantMember(token, merchant.merchant_uid, member.user_id, { make_primary: true }),
                          `${member.display_name} is now the primary login.`,
                        )
                      }
                    >
                      <Crown size={14} />
                    </button>
                    <button
                      className="ghost-button danger-button merchant-icon-button"
                      type="button"
                      disabled={busyKey !== null}
                      aria-label={`Remove ${member.display_name}`}
                      onClick={() => remove(member)}
                    >
                      {busyKey === `remove-${member.user_id}` ? (
                        <LoaderCircle className="is-spinning" size={14} />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <form onSubmit={add}>
        <div className="panel-head merchant-subhead">
          <div>
            <p className="section-kicker">Add a person</p>
            <h2>Give someone else access to this kitchen</h2>
          </div>
        </div>
        <div className="merchant-form-grid">
          <label>
            Google email (sign-in)
            <input {...field('email')} type="email" required maxLength={50} autoComplete="off" />
          </label>
          <label>
            Role
            <select {...field('role')}>
              {(Object.keys(ROLE_LABELS) as MerchantMemberRole[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </label>
          <label>
            First name
            <input {...field('firstName')} required maxLength={80} />
          </label>
          <label>
            Last name
            <input {...field('lastName')} maxLength={80} />
          </label>
          <label>
            Mobile (optional, for OTP sign-in)
            <input {...field('mobile')} inputMode="tel" maxLength={12} pattern="\+?[0-9]{6,12}" />
          </label>
        </div>
        {error ? <p className="error-banner">{error}</p> : null}
        {message ? <p className="success-banner">{message}</p> : null}
        <div className="merchant-form-actions">
          <button className="primary-button" type="submit" disabled={busyKey !== null}>
            {busyKey === 'add' ? <LoaderCircle className="is-spinning" size={16} /> : <UserPlus size={16} />} Add to team
          </button>
        </div>
      </form>
    </section>
  )
}
