import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, Undo2 } from 'lucide-react'

import {
  createAccountingEntity,
  createAccountingRegistration,
  getMerchantOffers,
  updateAccountingOfferProfile,
} from '../../lib/api'
import type { AccountingOfferProfileInput, AdminMerchantOffer, AdminMerchantOffers, AdminMerchantProfile } from '../../lib/types'
import { formatMoney } from './merchantUtils'

type Props = {
  token: string
  merchant: AdminMerchantProfile
}

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

function message(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback
}

/**
 * What a kitchen is paid when Cravix buys a dish from it and resells it.
 * The customer price stays on the Menu tab; delivery and platform fees are separate.
 */
export default function ResalePanel({ token, merchant }: Props) {
  const [data, setData] = useState<AdminMerchantOffers | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await getMerchantOffers(token, merchant.merchant_uid))
    } catch (reason) {
      setError(message(reason, 'Unable to load resale prices.'))
    }
  }, [merchant.merchant_uid, token])

  useEffect(() => {
    void load()
  }, [load])

  async function save(offer: AdminMerchantOffer, buyPrice: string | null) {
    if (!data?.operator_entity || !data.merchant_entity) return
    const ownKitchen = data.kitchen_type.toUpperCase() === 'IN_HOUSE'
    // Stopping resale restores the kitchen's normal terms: Cravix's own food for an
    // in-house kitchen, the restaurant's own sale through Cravix otherwise.
    const payload: AccountingOfferProfileInput = buyPrice
      ? {
          expected_revision: offer.profile?.revision ?? 0,
          selling_model: 'RESELLER',
          seller_entity_id: data.operator_entity.id,
          supplier_entity_id: data.merchant_entity.id,
          seller_registration_id: null,
          supplier_registration_id: null,
          commission_rate: null,
          procurement_unit_cost: buyPrice,
          price_basis: 'TAX_EXCLUSIVE',
          tax_category: 'RESTAURANT_SERVICE',
          tax_policy_reference: null,
        }
      : {
          expected_revision: offer.profile?.revision ?? 0,
          selling_model: ownKitchen ? 'OWN_KITCHEN' : 'MARKETPLACE',
          seller_entity_id: ownKitchen ? data.operator_entity.id : data.merchant_entity.id,
          supplier_entity_id: ownKitchen ? null : data.merchant_entity.id,
          seller_registration_id: null,
          supplier_registration_id: null,
          commission_rate: ownKitchen ? null : '0.00',
          procurement_unit_cost: null,
          price_basis: 'TAX_EXCLUSIVE',
          tax_category: 'RESTAURANT_SERVICE',
          tax_policy_reference: null,
        }
    setBusyId(offer.assignment_id)
    setError(null)
    setNotice(null)
    try {
      await updateAccountingOfferProfile(token, offer.assignment_id, payload)
      await load()
      setNotice(buyPrice ? `${offer.product_name}: kitchen gets ${formatMoney(buyPrice)}.` : `${offer.product_name} is no longer resold.`)
    } catch (reason) {
      setError(message(reason, 'Unable to save this price.'))
      await load()
    } finally {
      setBusyId(null)
    }
  }

  if (!data) {
    return (
      <section className="panel">
        {error ? <p className="error-banner">{error}</p> : <p className="muted-line"><LoaderCircle className="is-spinning" size={16} /> Loading…</p>}
      </section>
    )
  }

  const ready = data.operator_entity !== null && data.merchant_entity !== null

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <p className="section-kicker">Resale prices</p>
          <h2>What {data.merchant_name} gets when Cravix buys and resells</h2>
        </div>
      </div>
      <p className="muted-line">
        Leave a dish blank to keep the kitchen's normal payout. Set a buy price and this kitchen is paid only that for
        each one, packaging included, while the customer pays the Menu price less any product offer. Delivery and platform fees are
        separate. Payouts use these prices only while <code>RESALE_PAYOUTS_ENABLED</code> is on, and only for orders
        placed after the price was set.
      </p>

      {!ready ? <LegalSetup token={token} data={data} onDone={load} /> : null}
      {notice ? <p className="success-banner">{notice}</p> : null}
      {error ? <p className="error-banner">{error}</p> : null}

      {ready ? (
        <div className="menu-table" role="table" aria-label="Resale prices">
          <div className="menu-row resale-row menu-head" role="row">
            <span>Dish</span>
            <span>Customer pays</span>
            <span>Kitchen gets</span>
            <span>Cravix keeps</span>
            <span aria-hidden="true" />
          </div>
          {data.offers.map((offer) => (
            <ResaleRow
              // Remount after each save so the input shows the saved value.
              key={`${offer.assignment_id}:${offer.profile?.revision ?? 0}`}
              offer={offer}
              disabled={busyId !== null}
              busy={busyId === offer.assignment_id}
              onSave={(price) => void save(offer, price)}
            />
          ))}
          {data.offers.length === 0 ? <p className="muted-line">This kitchen has no dishes yet.</p> : null}
        </div>
      ) : null}
    </section>
  )
}

function ResaleRow({
  offer,
  disabled,
  busy,
  onSave,
}: {
  offer: AdminMerchantOffer
  disabled: boolean
  busy: boolean
  onSave: (price: string | null) => void
}) {
  const resold = offer.profile?.selling_model === 'RESELLER' ? offer.profile.procurement_unit_cost : null
  const margin = resold !== null && offer.customer_price !== null ? Number(offer.customer_price) - Number(resold) : null
  return (
    <div className={offer.active ? 'menu-row resale-row' : 'menu-row resale-row is-off'} role="row">
      <span className="menu-item">
        <span>
          <strong>{offer.product_name}</strong>
          <span className="muted-line">{offer.product_code}{offer.active ? '' : ' · off'}</span>
        </span>
      </span>
      <span className="menu-price">
        <span>{formatMoney(offer.customer_price)}</span>
        {offer.list_price !== null && offer.list_price !== offer.customer_price ? (
          <span className="muted-line">{formatMoney(offer.list_price)} before offer</span>
        ) : null}
      </span>
      <input
        className="menu-number"
        type="number"
        min={0}
        step="0.01"
        defaultValue={resold ?? ''}
        placeholder="Normal payout"
        disabled={disabled}
        aria-label={`Buy price for ${offer.product_name}`}
        onBlur={(event) => {
          const raw = event.target.value.trim()
          const next = raw === '' ? null : Number(raw).toFixed(2)
          const current = resold !== null ? Number(resold).toFixed(2) : null
          // Clearing the box is not a save: the undo button stops reselling.
          if (next === null || !(Number(next) >= 0)) event.target.value = current ?? ''
          else if (next !== current) onSave(next)
        }}
      />
      <span className={margin !== null && margin < 0 ? 'resale-loss' : undefined}>
        {margin === null ? '—' : formatMoney(margin)}
      </span>
      {busy ? (
        <LoaderCircle className="is-spinning" size={16} />
      ) : resold !== null ? (
        <button
          className="ghost-button merchant-icon-button"
          type="button"
          disabled={disabled}
          onClick={() => onSave(null)}
          aria-label={`Stop reselling ${offer.product_name}`}
          title="Stop reselling: back to the normal payout"
        >
          <Undo2 size={15} />
        </button>
      ) : (
        <span aria-hidden="true" />
      )}
    </div>
  )
}

/** Resale terms name Cravix as seller and this kitchen's business as supplier, so both must exist first. */
function LegalSetup({ token, data, onDone }: { token: string; data: AdminMerchantOffers; onDone: () => Promise<void> }) {
  const [operatorName, setOperatorName] = useState('')
  const [kitchenName, setKitchenName] = useState(data.merchant_name)
  const [kitchenGstin, setKitchenGstin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const gstin = kitchenGstin.trim().toUpperCase()
  const gstinInvalid = gstin !== '' && !GSTIN_PATTERN.test(gstin)

  async function create() {
    setBusy(true)
    setError(null)
    try {
      if (!data.operator_entity) {
        await createAccountingEntity(token, { code: 'CRAVIX', legal_name: operatorName.trim(), is_operator: true, merchant_uid: null })
      }
      if (!data.merchant_entity) {
        const entity = await createAccountingEntity(token, {
          code: `KITCHEN-${data.merchant_uid}`,
          legal_name: kitchenName.trim(),
          is_operator: false,
          merchant_uid: data.merchant_uid,
        })
        if (gstin) await createAccountingRegistration(token, { entity_id: entity.id, gstin, state_code: gstin.slice(0, 2) })
      }
      await onDone()
    } catch (reason) {
      setError(message(reason, 'Unable to save the legal details.'))
      await onDone()
    } finally {
      setBusy(false)
    }
  }

  const missingName = (!data.operator_entity && !operatorName.trim()) || (!data.merchant_entity && !kitchenName.trim())

  return (
    <div className="merchant-subhead">
      <p className="muted-line">First record the two legal businesses in the purchase: Cravix, which buys, and this kitchen, which sells to it.</p>
      <div className="merchant-form-grid">
        {!data.operator_entity ? (
          <label className="merchant-form-wide">
            <span>Cravix legal name (once for all kitchens)</span>
            <input value={operatorName} onChange={(event) => setOperatorName(event.target.value)} placeholder="As on the GST certificate" />
          </label>
        ) : null}
        {!data.merchant_entity ? (
          <>
            <label>
              <span>Kitchen's legal business name</span>
              <input value={kitchenName} onChange={(event) => setKitchenName(event.target.value)} />
            </label>
            <label>
              <span>Kitchen GSTIN (optional)</span>
              <input value={kitchenGstin} onChange={(event) => setKitchenGstin(event.target.value)} placeholder="27ABCDE1234F1Z5" />
              {gstinInvalid ? <small className="resale-loss">This is not a valid GSTIN.</small> : null}
            </label>
          </>
        ) : null}
        {error ? <p className="error-banner merchant-form-wide">{error}</p> : null}
        <div className="merchant-form-actions">
          <button className="primary-button" type="button" onClick={() => void create()} disabled={busy || missingName || gstinInvalid}>
            {busy ? <LoaderCircle className="is-spinning" size={16} /> : null} Save legal details
          </button>
        </div>
      </div>
    </div>
  )
}
