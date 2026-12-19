export type AdminSession = {
  access_token: string
  token_type: string
  user_id: number
  account_no: number | null
  role: string
  is_admin: boolean
  display_name: string | null
  email_address: string | null
  mobile_no: string | null
}

export type AdminAdministrator = {
  user_id: number
  display_name: string | null
  email_address: string | null
  mobile_no: string | null
  status_cd: string | null
  roles: string[]
  entityAccess: string[]
  googleLinked: boolean
  isProtectedOwner: boolean
  lastLoginDate: string | null
  createdAt: string | null
}

export type AdminAdministratorResult = {
  total: number
  items: AdminAdministrator[]
}

export type AdminZoneSummary = {
  zone_code: string | null
  zone_name: string | null
  orders_today: number
  active_orders: number
  completed_today: number
  online_riders: number
  pending_merchant_payout_amount: string
}

export type AdminOrderListItem = {
  order_no: number
  basket_uid: number
  order_status: string
  order_placed_on: string | null
  completed_at: string | null
  customer_name: string | null
  customer_mobile: string | null
  delivery_address: string | null
  service_zone_code: string | null
  service_zone_name: string | null
  merchant_names: string[]
  rider_names: string[]
  payment_status: string | null
  payment_amount: string | null
  payment_method_type: string | null
  child_order_count: number
  issue_flags: string[]
}

export type AdminOrderCounts = {
  open: number
  completed: number
  cancelled: number
  all: number
  attention: number
}

export type AdminOrderSearchResult = {
  total: number
  page: number
  page_size: number
  items: AdminOrderListItem[]
  counts?: AdminOrderCounts
}

export type AdminOrderStatusGroup = 'OPEN' | 'COMPLETED' | 'CANCELLED' | 'ALL'

export type AdminOrderActivity = {
  id: number
  occurred_at: string | null
  event_type: string
  label: string
  actor_name: string | null
  subject: string
  details: Record<string, string | number | boolean | null>
}

export type AdminOrderCreatedEvent = {
  order_no: number
  service_zone_code: string | null
  service_zone_name: string | null
  order_placed_on: string | null
}

export type AdminOrderUpdatedEvent = {
  order_no: number
  order_status: string | null
}

export type AdminRiderUpdatedEvent = {
  rider_uid: number
  display_name: string | null
  status_cd: string | null
  availability_status: string | null
  latitude: number | null
  longitude: number | null
  location_updated_at: string | null
}

export type AdminParty = {
  name: string | null
  mobile_no: string | null
  email_address: string | null
}

export type AdminDelivery = {
  full_address: string | null
  service_zone_code: string | null
  service_zone_name: string | null
  latitude: number | null
  longitude: number | null
  address_label: string | null
}

export type AdminPaymentSummary = {
  payment_id?: number | null
  payment_status: string | null
  payment_amount: string | null
  payment_method_type: string | null
  payment_date: string | null
  gateway_order_no: string | null
}

export type AdminMerchantMini = {
  merchant_uid: number
  display_name: string
  mobile_no: string | null
  location_label: string | null
  kitchen_type: string | null
  availability_status: string | null
}

export type AdminRiderMini = {
  rider_uid: number
  display_name: string
  mobile_no: string | null
  availability_status: string
  latitude: number | null
  longitude: number | null
  location_updated_at: string | null
}

export type AdminOrderItem = {
  item_no: number
  product_code: string
  product_name: string
  quantity: string
  image_url: string | null
}

export type AdminTimelineStep = {
  label: string
  status: string
  timestamp: string | null
}

export type AdminFulfillmentGroup = {
  wo_no: number
  order_status: string
  merchant: AdminMerchantMini | null
  rider: AdminRiderMini | null
  accepted_at: string | null
  prep_started_at: string | null
  ready_at: string | null
  completed_at: string | null
  subtotal_amount: string
  payout_amount: string | null
  payout_status: string | null
  estimated_prep_minutes: number | null
  items: AdminOrderItem[]
  timeline: AdminTimelineStep[]
}

export type AdminOrderJourney = {
  current_stage: string
  dispatch_status: string | null
  rider: AdminRiderMini | null
  steps: AdminTimelineStep[]
}

export type AdminOrderDetail = {
  order_no: number
  basket_uid: number
  order_status: string
  order_placed_on: string | null
  issue_flags: string[]
  customer: AdminParty
  delivery: AdminDelivery
  payment: AdminPaymentSummary
  journey: AdminOrderJourney | null
  fulfillment_groups: AdminFulfillmentGroup[]
}

export type AdminRiderListItem = {
  rider_uid: number
  display_name: string
  first_name: string | null
  last_name: string | null
  email_address: string | null
  mobile_no: string | null
  vehicle_type: string | null
  status_cd: string
  availability_status: string
  service_zone_codes: string[]
  google_linked: boolean
  latitude: number | null
  longitude: number | null
  location_updated_at: string | null
  active_order_no: number | null
  active_order_status: string | null
  default_payout_amount: string
  pending_payout_amount: string
}

export type AdminRiderProfile = {
  rider_uid: number
  user_id: number
  display_name: string
  email_address: string | null
  mobile_no: string | null
  vehicle_type: string | null
  status_cd: string
  availability_status: string
  default_payout_amount: string
  latitude: number | null
  longitude: number | null
  location_updated_at: string | null
  service_zone_codes: string[]
}

export type AdminRiderListResult = {
  total: number
  items: AdminRiderListItem[]
}

export type AdminMerchantProfile = {
  merchant_uid: number
  user_id: number
  display_name: string
  fssai_registration_no: string | null
  email_address: string | null
  mobile_no: string | null
  pickup_group_code: string | null
  kitchen_type: string
  status_cd: string
  availability_status: string
  effective_availability_status: string
  pause_active: boolean
  pause_scheduled: boolean
  pause_start_at: string | null
  pause_end_at: string | null
  default_prep_minutes: number
  location_label: string | null
  coverage_zone_codes: string[]
  first_name?: string | null
  last_name?: string | null
  address?: string | null
  latitude?: number | null
  longitude?: number | null
  google_linked?: boolean
  active_product_count?: number
  /** Packaging charge per order from this kitchen; null uses the checkout default. */
  packaging_fee?: string | null
  /** People who can sign in to this kitchen. */
  member_count?: number
}

export type MerchantMemberRole = 'OWNER' | 'MANAGER' | 'STAFF'

/** One person who can sign in to a kitchen. Every member's phones get its order alerts. */
export type AdminMerchantMember = {
  user_id: number
  email_address: string | null
  first_name: string | null
  last_name: string | null
  display_name: string
  mobile_no: string | null
  role_cd: MerchantMemberRole
  status_cd: string
  /** The kitchen's main login and contact; always an owner, cannot be removed. */
  is_primary: boolean
  google_linked: boolean
  last_login_at: string | null
  alert_device_count: number
  added_at: string | null
}

export type MerchantMemberInput = {
  email_address: string
  first_name: string
  last_name?: string
  mobile_no?: string
  role_cd: MerchantMemberRole
}

export type AdminCatalogProduct = {
  ProductCode: string
  ProductDescription: string | null
  ProductType: string
  ImageUrl: string
}

export type AdminProductMerchantAssignment = {
  product_code: string
  merchant_uid: number
  merchant_name: string
  prep_time_minutes: number
  active_yn: string
  price_override: string | null
}

export type AdminServiceZone = {
  code: string
  name: string
  description: string | null
  is_active: boolean
}

export type AdminMerchantPayoutSummary = {
  merchant_uid: number
  merchant_name: string
  location_label: string | null
  completed_orders: number
  pending_orders: number
  total_payout_amount: string
  paid_payout_amount: string
  pending_payout_amount: string
  last_order_at: string | null
  last_paid_at: string | null
}

export type AdminMerchantPayoutSummaryResult = {
  total: number
  page: number
  page_size: number
  items: AdminMerchantPayoutSummary[]
}

export type AdminMerchantPayoutOrder = {
  /** This kitchen's ticket: what a settlement lists. */
  wo_no: number
  /** The customer's order number, the one to show. Absent from APIs before it was added. */
  order_no?: number
  order_status: string
  order_placed_on: string | null
  earned_at: string | null
  payout_amount: string
  payout_status: string
  settled_at: string | null
  settlement_id?: number | null
  customer_name: string | null
  service_zone_code: string | null
  delivery_address: string | null
}

/** One payment to a kitchen for a set of its completed orders. Dates are India-time days. */
export type AdminMerchantSettlement = {
  settlement_id: number
  paid_on: string
  settled_at: string
  amount: string
  orders_count: number
  orders_from: string
  orders_to: string
  payment_method: SettlementMethod
  reference: string | null
  note: string | null
}

export type AdminMerchantPayoutDetail = {
  summary: AdminMerchantPayoutSummary
  orders: AdminMerchantPayoutOrder[]
  /** Newest first. Absent from APIs before merchant settlements were recorded. */
  settlements?: AdminMerchantSettlement[]
}

export type AdminDashboard = {
  generated_at: string
  zone_code: string | null
  orders_today: number
  active_orders: number
  ready_for_pickup: number
  in_transit: number
  completed_today: number
  online_riders: number
  active_merchants: number
  pending_merchant_payout_amount: string
  pending_rider_payout_amount: string
  zone_summary: AdminZoneSummary[]
  attention_orders: AdminOrderListItem[]
  recent_orders: AdminOrderListItem[]
}

export type AdminOrderHistoryDay = {
  date: string
  completed_orders: number
  gross_revenue: string
}

export type AdminOrderHistory = {
  generated_at: string
  zone_code: string | null
  period_days: number
  completed_orders: number
  completed_today: number
  gross_revenue: string
  average_order_value: string
  average_fulfillment_minutes: number | null
  daily: AdminOrderHistoryDay[]
  recent_completed_orders: AdminOrderListItem[]
}

export type AdminReferralConfig = {
  enabled: boolean
  startAt: string | null
  endAt: string | null
  referrerRewardPoints: string
  referrerRewardAmount: string
  refereeRewardPoints: string
  refereeRewardAmount: string
  pointsToCurrencyRate: string
  minimumOrderValue: string
  maxReferralsPerUser: number
  maxEarningsPerUser: string
  maxWalletUsagePercent: string
  testMode: boolean
}

export type AdminReferralAnalytics = {
  totalReferralsSent: number
  totalSignedUp: number
  successfulConversions: number
  referredRevenue: string
  totalRewardsDistributed: string
  pendingRewardsAmount: string
}

export type AdminReferralListItem = {
  id: number
  referrerName: string | null
  referrerEmail: string | null
  referralCode: string
  refereeName: string | null
  refereeMobile: string | null
  status: string
  rewardStatus: string
  qualifyingOrderNo: number | null
  referrerRewardAmount: string
  refereeRewardAmount: string
  createdAt: string | null
  qualifiedAt: string | null
  rewardedAt: string | null
  rejectionReason: string | null
}

export type AdminReferralListResult = {
  total: number
  page: number
  pageSize: number
  items: AdminReferralListItem[]
}

export type AdminWalletCreditResponse = {
  result: string
  walletAmount: string
  totalPoints: string
}

export type CountryActivity = {
  country_code: string
  login_count: number
  unique_users: number
  last_seen_at: string | null
}

export type ObservabilitySummary = {
  window_hours: number
  total_errors: number
  backend_errors: number
  client_errors: number
  security_events: number
  authentication_failures: number
  authorization_failures: number
  rate_limit_events: number
  successful_logins: number
  affected_users: number
  anonymous_sources: number
  country_activity: CountryActivity[]
}

export type OperationalEvent = {
  id: number
  event_uid: string
  occurred_at: string
  category: 'ERROR' | 'SECURITY' | 'AUTH'
  event_type: string
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL'
  source: string
  user_id: number | null
  user_display_name: string | null
  user_email: string | null
  anonymous_id: string | null
  source_ip: string | null
  country_code: string | null
  country_source: string | null
  network_country_code: string | null
  network_edge: string | null
  request_id: string | null
  method: string | null
  endpoint: string | null
  flow: string | null
  status_code: number | null
  error_code: string | null
  user_message: string | null
  exception_type: string | null
  fingerprint: string | null
  platform: string | null
  app_version: string | null
  user_agent: string | null
  duration_ms: number | null
  exception_blob: Record<string, unknown> | null
  integrity_valid: boolean
}

export type OperationalEventResult = {
  total: number
  page: number
  pageSize: number
  items: OperationalEvent[]
}

export type DispatchIncident = {
  id: number
  delivery_task_id: number
  parent_wo_no: number
  service_zone_code: string | null
  task_status: string
  rider_uid: number | null
  incident_type: string
  severity: string
  status_cd: string
  title: string
  details: Record<string, unknown> | null
  first_detected_at: string
  last_detected_at: string
  last_notified_at: string | null
  acknowledged_at: string | null
  resolved_at: string | null
  resolution_note?: string | null
  /** Nothing clears it by itself (a kitchen declined the order): resolve it once followed up. */
  needs_manual_resolution?: boolean
}

export type DispatchIncidentResult = {
  total: number
  page: number
  pageSize: number
  items: DispatchIncident[]
}

export type AdminProductSubmission = {
  product_code: string
  product_des: string
  category_des: string | null
  price: string
  description: string | null
  prep_time_minutes: number | null
  image_url: string | null
  status_cd: string
  rejection_reason: string | null
  submitted_at: string
  reviewed_at: string | null
  merchant_uid: number
  merchant_name: string
}

export type AdminPartnerComplianceItem = {
  document_id: number
  partner_type: 'RIDER' | 'MERCHANT'
  partner_uid: number
  partner_name: string
  email_address: string | null
  document_type: string
  title: string
  description: string
  status_cd: 'MISSING' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED'
  required: boolean
  due_at: string | null
  submitted_at: string | null
  reviewed_at: string | null
  rejection_reason: string | null
  overdue: boolean
}

export type SearchOutcome = 'ZERO_RESULT' | 'LOW_RESULT' | 'HEALTHY'

export type SearchDayGroup = {
  day: string
  searches: number
  distinct_terms: number
  zero_result_searches: number
  distinct_searchers: number
}

export type SearchTermStat = {
  term: string
  sample_raw_term: string | null
  searches: number
  distinct_searchers: number
  average_result_count: number
  zero_result_searches: number
  zero_result_rate: number
  last_searched_at: string | null
  outcome_cd: SearchOutcome
}

export type SearchTermZone = {
  service_zone_code: string | null
  searches: number
  zero_result_searches: number
  distinct_terms: number
}

export type SearchAnalyticsSummary = {
  generated_at: string
  date_from: string
  date_to: string
  service_zone_code: string | null
  total_searches: number
  distinct_terms: number
  distinct_searchers: number
  zero_result_searches: number
  zero_result_rate: number
  days: SearchDayGroup[]
  top_terms: SearchTermStat[]
  unmet_terms: SearchTermStat[]
  zones: SearchTermZone[]
}

export type AnnouncementTone = 'INFO' | 'SUCCESS' | 'WARNING'
export type AnnouncementAudience = 'ALL' | 'ZONE' | 'OUT_OF_AREA'

export type AdminZoneOperations = {
  code: string
  name: string
  is_active: boolean
  ordering_open: boolean
  closed_message: string | null
  reopens_at: string | null
  ordering_updated_at: string | null
  ordering_updated_by: string | null
}

export type AdminAnnouncement = {
  id: number
  message: string
  tone: AnnouncementTone
  audience: AnnouncementAudience
  service_zone_code: string | null
  starts_at: string | null
  expires_at: string
  active: boolean
  status: 'SCHEDULED' | 'LIVE' | 'EXPIRED' | 'DISABLED'
  created_by: string | null
  created_at: string | null
}

export type AdminOperations = {
  zones: AdminZoneOperations[]
  announcements: AdminAnnouncement[]
}

export type AnnouncementInput = {
  message: string
  tone: AnnouncementTone
  audience: AnnouncementAudience
  service_zone_code: string | null
  starts_at: string | null
  expires_at: string
  active: boolean
}

export type AdminMerchantMenuItem = {
  product_code: string
  product_description: string
  product_type: string
  category_code: number | null
  category_description: string | null
  image_url: string | null
  prep_time_minutes: number
  active_yn: 'Y' | 'N'
  price_override: string | null
  effective_price: string | null
  base_price: string | null
}

export type AdminCatalogProductRow = {
  product_code: string
  name: string
  category_description: string | null
  base_price: string | null
  image_url: string | null
  status_cd: string | null
  merchant_count: number
}

export type MerchantUpdateInput = Partial<{
  email_address: string
  first_name: string
  last_name: string | null
  display_name: string
  mobile_no: string | null
  password: string
  fssai_registration_no: string
  kitchen_type: 'IN_HOUSE' | 'VENDOR'
  default_prep_minutes: number
  location_label: string | null
  pickup_group_code: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  /** Explicit null clears the override so the checkout default applies. */
  packaging_fee: string | null
}>

export type AdminCheckoutChargeZone = {
  code: string
  name: string
  is_active: boolean
  /** Null when the zone has no fee of its own; checkout then uses the standard DELIVERY charge. */
  delivery_fee: string | null
}

/** What every customer bill adds on top of the items. Money is a decimal string in rupees. */
export type AdminCheckoutCharges = {
  platform_fee: string
  default_packaging_fee: string
  gst_enabled: boolean
  /** Percent on item total plus packaging. */
  food_gst_rate: string
  /** Percent on the platform fee. */
  fees_gst_rate: string
  /** Percent on the delivery fee. */
  delivery_gst_rate: string
  updated_at: string | null
  updated_by: string | null
  zones: AdminCheckoutChargeZone[]
}

/** Any subset; omitted fields are unchanged. */
export type CheckoutChargesInput = Partial<{
  platform_fee: string
  default_packaging_fee: string
  gst_enabled: boolean
  food_gst_rate: string
  fees_gst_rate: string
  delivery_gst_rate: string
  zone_delivery_fees: Record<string, string>
}>

/** Earnings Cravix owes a rider and the cash-on-delivery money they hold. */
export type RiderSettlementBalance = {
  earnings_amount: string
  deliveries_count: number
  cash_collected_amount: string
  cash_orders_count: number
  /** earnings - cash. Positive: pay the rider. Negative: collect from the rider. */
  net_amount: string
}

export type RiderSettlement = {
  settlement_id: number
  settled_at: string
  earnings_amount: string
  cash_collected_amount: string
  net_amount: string
  deliveries_count: number
  cash_orders_count: number
  payment_method: SettlementMethod
  reference: string | null
  note: string | null
  /** Day the money moved (India time). Null on settlements recorded before it was asked for. */
  paid_on?: string | null
}

export type SettlementMethod = 'UPI' | 'BANK_TRANSFER' | 'CASH' | 'OTHER'

export type AdminRiderSettlementItem = {
  kind: 'EARNING' | 'CASH'
  order_no: number
  amount: string
  occurred_on: string
}

export type AdminRiderSettlementView = {
  rider_uid: number
  rider_name: string | null
  pending: RiderSettlementBalance
  pending_items: AdminRiderSettlementItem[]
  settlements: RiderSettlement[]
}

/** Accounting foundations only: these profiles do not activate taxes or payouts. */
export type AccountingSellingModel = 'OWN_KITCHEN' | 'MARKETPLACE' | 'RESELLER'
export type AccountingCommissionBasis = 'ITEMS_ONLY' | 'ITEMS_AND_PACKAGING'
export type AccountingTaxCategory = 'UNREVIEWED' | 'RESTAURANT_SERVICE' | 'GOODS'
export type AccountingPriceBasis = 'UNREVIEWED' | 'TAX_EXCLUSIVE' | 'TAX_INCLUSIVE'

export type AccountingEntityInput = {
  code: string
  legal_name: string
  is_operator: boolean
  merchant_uid: number | null
}

export type AdminAccountingEntity = AccountingEntityInput & { id: number }

export type AccountingRegistrationInput = {
  entity_id: number
  gstin: string
  state_code: string
}

export type AdminAccountingRegistration = AccountingRegistrationInput & { id: number }

export type AccountingOfferProfileInput = {
  /** Zero for the first profile; subsequent writes must name the revision reviewed. */
  expected_revision: number
  selling_model: AccountingSellingModel
  seller_entity_id: number
  supplier_entity_id: number | null
  seller_registration_id: number | null
  supplier_registration_id: number | null
  /** Decimal percentage string; null when commission does not apply. */
  commission_rate: string | null
  commission_basis?: AccountingCommissionBasis
  /** Rupees as a decimal string; null when procurement does not apply. */
  procurement_unit_cost: string | null
  /** Rupees as a decimal string, defaulting to zero on the server. */
  procurement_packaging_cost?: string
  tax_category?: AccountingTaxCategory
  /** Only TAX_EXCLUSIVE enables allocation previews; other bases need review. */
  price_basis?: AccountingPriceBasis
  tax_policy_reference: string | null
}

export type AdminAccountingOfferProfile = Omit<
  AccountingOfferProfileInput,
  'expected_revision' | 'commission_basis' | 'procurement_packaging_cost' | 'tax_category' | 'price_basis'
> & {
  id: number
  assignment_id: number
  revision: number
  allocation_mode: 'PREVIEW_ONLY'
  commission_basis: AccountingCommissionBasis
  procurement_packaging_cost: string
  tax_category: AccountingTaxCategory
  price_basis: AccountingPriceBasis
  created_at: string
}

/** One dish a kitchen sells, with what the customer pays and the current commercial terms. */
export type AdminMerchantOffer = {
  assignment_id: number
  product_code: string
  product_name: string
  active: boolean
  /** Menu price before any product offer and GST; null when the dish has no price. */
  list_price: string | null
  /** What every customer pays after the dish's general offer, before GST. */
  customer_price: string | null
  profile: AdminAccountingOfferProfile | null
}

export type AdminMerchantOffers = {
  merchant_uid: number
  merchant_name: string
  kitchen_type: string
  /** Cravix's own legal entity; resale terms need it. */
  operator_entity: AdminAccountingEntity | null
  /** This kitchen's legal business; resale terms need it. */
  merchant_entity: AdminAccountingEntity | null
  registrations: AdminAccountingRegistration[]
  offers: AdminMerchantOffer[]
}

export type TaxInvoiceParty = { name: string; address: string | null; gstin: string | null; fssai: string | null }

export type TaxInvoiceLine = {
  description: string
  sac: string
  quantity: string | null
  taxable_value: string
  gst_rate: string
  cgst_rate: string
  cgst: string
  sgst_rate: string
  sgst: string
  total: string
}

/** A GST invoice as issued: frozen when the order completed. */
export type TaxInvoice = {
  invoice_no: string
  issued_at: string
  order_no: number
  supply_type: 'OWN_SUPPLY' | 'ECO_SECTION_9_5'
  supplier: TaxInvoiceParty
  issued_by: TaxInvoiceParty
  kitchens: { name: string; fssai: string | null }[]
  recipient: { name: string; place_of_supply: string }
  lines: TaxInvoiceLine[]
  taxable_value: string
  cgst_amount: string
  sgst_amount: string
  invoice_total: string
  notes: string[]
  order_summary: { discount: string; amount_payable: string } | null
}

export type AdminTaxInvoiceMonth = {
  month: string
  invoices: TaxInvoice[]
  /** Completed orders charged GST with no invoice, e.g. while invoices were switched off. */
  orders_missing_invoice: number[]
}

/** Stored server evidence, not a tax invoice or an instruction to settle a merchant. */
export type AccountingSnapshot = Record<string, unknown>

export type AdminOrderAccounting =
  | { order_no: number; status: 'RECORDED'; snapshot: AccountingSnapshot }
  | { order_no: number; status: 'LEGACY_UNAVAILABLE'; snapshot: null }

/** Payment ledger (admin). Amounts are rupee strings except attempt.amount_minor (paise). */
export interface PaymentAttemptView {
  id: number
  provider: string
  state_cd: string
  amount_minor: number
  currency: string
  provider_order_id: string | null
  provider_payment_id: string | null
  order_no: number | null
  client_confirmed_at: string | null
  captured_at: string | null
  failed_at: string | null
  expires_at: string | null
  failure_code: string | null
  failure_reason: string | null
}

export interface RefundView {
  id: number
  payment_id: number
  order_no: number | null
  provider: string
  amount: string
  wallet_amount: string
  reason_cd: string
  note: string | null
  state_cd: string
  provider_refund_id: string | null
  requested_at: string | null
  completed_at: string | null
  failure_reason: string | null
}

export interface AdminPaymentView {
  payment_id: number
  user_id: number
  order_no: number | null
  payment_status: string
  payment_type: string
  payment_method_type: string | null
  /** APP, CASH or PAY_LATER once a pay-on-delivery order was settled or handed over. */
  settlement_cd?: string | null
  pay_later_since?: string | null
  gross_amount: string | null
  wallet_amount_used: string
  payment_amount: string
  payment_date: string | null
  attempts: PaymentAttemptView[]
  refunds: RefundView[]
  refundable_amount: string
}

export interface PaymentExceptionView {
  kind: string
  reference: string
  payment_id: number | null
  order_no: number | null
  since: string | null
  detail: string
}

export interface PaymentExceptionsResult {
  items: PaymentExceptionView[]
  total: number
}

export interface CancelOrderResponse {
  order_no: number
  status_cd: string
  cancelled_at: string
  reason_cd: string
  rider_released: boolean
  kitchen_notified: boolean
  refund: RefundView | null
}

/** OPEN waits for a Cravix reply, ANSWERED waits for the customer (or to be closed), CLOSED is final for the customer. */
export type SupportTicketStatus = 'OPEN' | 'ANSWERED' | 'CLOSED'
export type SupportTicketFilter = 'ACTIVE' | 'OPEN' | 'ANSWERED' | 'CLOSED' | 'ALL'

export interface SupportPhone {
  display: string
  dial: string
}

export interface AdminSupportCustomer {
  user_id: number
  name: string | null
  mobile_no: string | null
  email_address: string | null
}

export interface AdminSupportCounts {
  open: number
  answered: number
  closed: number
  /** OPEN with no first reply inside the promised hours. */
  overdue: number
}

export interface AdminSupportTicketListItem {
  id: number
  reference: string
  status: SupportTicketStatus
  complaint_type: string
  complaint_type_label: string
  /** The customer's order number, never a kitchen ticket. */
  order_no: number | null
  customer: AdminSupportCustomer
  created_at: string | null
  last_message_at: string | null
  awaiting_reply_since: string | null
  first_staff_reply_at: string | null
  response_due_at: string | null
  response_overdue: boolean
  closed_at: string | null
  message_count: number
  preview: string
}

export interface AdminSupportTicketList {
  total: number
  page: number
  pageSize: number
  counts: AdminSupportCounts
  items: AdminSupportTicketListItem[]
}

export interface AdminSupportMessage {
  id: number
  author: 'CUSTOMER' | 'CRAVIX'
  /** CLOSED carries the resolution note; REOPENED has no text. */
  kind: 'MESSAGE' | 'CLOSED' | 'REOPENED'
  body: string
  created_at: string | null
  author_name: string | null
}

export interface AdminSupportOrder {
  order_no: number
  order_status: string
  placed_at: string | null
  payment_id: number | null
  payment_status: string | null
  payment_method_type: string | null
  payment_amount: string | null
}

export interface AdminSupportTicketDetail extends AdminSupportTicketListItem {
  messages: AdminSupportMessage[]
  order: AdminSupportOrder | null
  resolution_note: string | null
  closed_by: string | null
}

export interface AdminSupportSettings {
  phone_primary: string | null
  phone_secondary: string | null
  call_hours: string | null
  /** What the customer app shows right now. */
  phones: SupportPhone[]
  updated_at: string | null
  updated_by: string | null
  tickets_enabled: boolean
  first_response_hours: number
  resolution_days: number
}

export interface SupportSettingsInput {
  phone_primary: string | null
  phone_secondary: string | null
  call_hours: string | null
}
