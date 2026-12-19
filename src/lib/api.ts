import type {
  AdminPaymentView,
  CancelOrderResponse,
  PaymentExceptionsResult,
  RefundView,
  AdminDashboard,
  AdminOrderHistory,
  AdminCatalogProduct,
  DispatchIncident,
  DispatchIncidentResult,
  AdminMerchantProfile,
  AdminMerchantPayoutDetail,
  AdminMerchantPayoutSummaryResult,
  AdminOrderDetail,
  AdminOrderCreatedEvent,
  AdminOrderSearchResult,
  AdminRiderSettlementView,
  SettlementMethod,
  OperationalEventResult,
  ObservabilitySummary,
  AdminReferralAnalytics,
  AdminReferralConfig,
  AdminReferralListResult,
  AdminRiderListResult,
  AdminRiderProfile,
  AdminSession,
  AdminProductMerchantAssignment,
  AdminProductSubmission,
  AdminPartnerComplianceItem,
  AdminServiceZone,
  AdminAdministrator,
  AdminAdministratorResult,
  AdminWalletCreditResponse,
  SearchAnalyticsSummary,
  AdminOperations,
  AnnouncementInput,
  AdminCheckoutCharges,
  CheckoutChargesInput,
  AdminMerchantMenuItem,
  AdminMerchantMember,
  MerchantMemberInput,
  MerchantMemberRole,
  AdminCatalogProductRow,
  MerchantUpdateInput,
  AdminOrderActivity,
  AdminOrderStatusGroup,
  AdminOrderUpdatedEvent,
  AdminRiderUpdatedEvent,
  AccountingEntityInput,
  AdminAccountingEntity,
  AccountingRegistrationInput,
  AdminAccountingRegistration,
  AccountingOfferProfileInput,
  AdminAccountingOfferProfile,
  AdminOrderAccounting,
  AdminMerchantOffers,
  AdminTaxInvoiceMonth,
  AdminSupportCounts,
  AdminSupportSettings,
  AdminSupportTicketDetail,
  AdminSupportTicketList,
  SupportSettingsInput,
  SupportTicketFilter,
} from './types'

const PRODUCTION_ADMIN_ORIGIN = 'https://admin.cravix.co.in'
const PRODUCTION_API_BASE_URL = 'https://api.cravix.co.in/api/v1'
const DEFAULT_API_BASE_URL = 'https://easy-subscription-python-api-production.up.railway.app/api/v1'
const DEFAULT_GOOGLE_CLIENT_ID = '448494748748-hiu2s00n0fkegd8p23n3g2tuaihqjfdi.apps.googleusercontent.com'
const configuredApiBaseUrl = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim()
const API_BASE_URL =
  typeof window !== 'undefined' && window.location.origin === PRODUCTION_ADMIN_ORIGIN
    ? PRODUCTION_API_BASE_URL
    : configuredApiBaseUrl || DEFAULT_API_BASE_URL

export const appConfig = {
  apiBaseUrl: API_BASE_URL,
  googleClientId: ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '').trim() || DEFAULT_GOOGLE_CLIENT_ID,
  allowMockGoogle: ((import.meta.env.VITE_ALLOW_MOCK_GOOGLE as string | undefined) ?? 'false').trim() === 'true',
  dashboardPollIntervalMs: 15000,
}

export class ApiError extends Error {
  readonly status: number
  readonly requestId: string | null

  constructor(message: string, status: number, requestId: string | null = null) {
    super(message)
    this.status = status
    this.requestId = requestId
  }
}

let reportingClientError = false
const recentClientErrors = new Map<string, number>()
const fallbackInstallationId =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `admin-${Date.now()}-${Math.random().toString(36).slice(2)}`

function clientCountry(): string | undefined {
  const region = navigator.language.split('-')[1]?.toUpperCase()
  return region?.length === 2 ? region : undefined
}

function installationId(): string {
  const key = 'cravix.admin.installation-id'
  try {
    const existing = window.localStorage.getItem(key)
    if (existing) return existing
    const generated = window.crypto.randomUUID()
    window.localStorage.setItem(key, generated)
    return generated
  } catch {
    return fallbackInstallationId
  }
}

function sanitizedClientMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw
    .replace(/bearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(
      /(authorization|password|passwd|otp|secret|token|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi,
      '$1=[REDACTED]',
    )
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 500)
}

function diagnosticBlob(error: unknown): Record<string, string> | undefined {
  if (!(error instanceof Error)) return undefined
  const stackTrace = error.stack
    ?.replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .slice(0, 6000)
  return {
    error_name: error.name.slice(0, 120),
    ...(stackTrace ? { stack_trace: stackTrace } : {}),
  }
}

export async function reportAdminClientError(
  flow: string,
  error: unknown,
  token?: string,
): Promise<void> {
  if (reportingClientError) return
  const message = sanitizedClientMessage(error)
  const status = error instanceof ApiError ? error.status : undefined
  const requestId = error instanceof ApiError ? error.requestId : null
  const dedupeKey = `${flow}|${status ?? ''}|${message}`
  const now = Date.now()
  if (now - (recentClientErrors.get(dedupeKey) ?? 0) < 5000) return
  recentClientErrors.set(dedupeKey, now)
  reportingClientError = true
  try {
    const country = clientCountry()
    await fetch(`${API_BASE_URL}/telemetry/client-errors`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(country ? { 'X-Client-Country': country } : {}),
      },
      body: JSON.stringify({
        source: 'ADMIN_PWA',
        flow: flow.replace(/[\r\n]+/g, ' ').slice(0, 80),
        message,
        error_code: status ? `http_${status}` : 'admin_client_error',
        status_code: status,
        request_id: requestId,
        occurred_at: new Date().toISOString(),
        platform: 'WEB',
        app_version: String(import.meta.env.VITE_APP_VERSION ?? 'unknown'),
        installation_id: installationId(),
        exception_type: error instanceof Error ? error.name.slice(0, 120) : undefined,
        exception_blob: diagnosticBlob(error),
      }),
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    // Admin diagnostics must not hide or replace the original failure.
  } finally {
    reportingClientError = false
  }
}

function pickValue<T>(payload: Record<string, unknown>, camelKey: string, snakeKey: string): T | undefined {
  if (camelKey in payload) {
    return payload[camelKey] as T
  }
  if (snakeKey in payload) {
    return payload[snakeKey] as T
  }
  return undefined
}

function normalizeReferralConfig(payload: Record<string, unknown>): AdminReferralConfig {
  return {
    enabled: Boolean(payload.enabled),
    startAt: pickValue<string | null>(payload, 'startAt', 'start_at') ?? null,
    endAt: pickValue<string | null>(payload, 'endAt', 'end_at') ?? null,
    referrerRewardPoints: String(
      pickValue<string | number>(payload, 'referrerRewardPoints', 'referrer_reward_points') ?? '0',
    ),
    referrerRewardAmount: String(
      pickValue<string | number>(payload, 'referrerRewardAmount', 'referrer_reward_amount') ?? '0',
    ),
    refereeRewardPoints: String(
      pickValue<string | number>(payload, 'refereeRewardPoints', 'referee_reward_points') ?? '0',
    ),
    refereeRewardAmount: String(
      pickValue<string | number>(payload, 'refereeRewardAmount', 'referee_reward_amount') ?? '0',
    ),
    pointsToCurrencyRate: String(
      pickValue<string | number>(payload, 'pointsToCurrencyRate', 'points_to_currency_rate') ?? '1',
    ),
    minimumOrderValue: String(
      pickValue<string | number>(payload, 'minimumOrderValue', 'minimum_order_value') ?? '0',
    ),
    maxReferralsPerUser: Number(
      pickValue<number | string>(payload, 'maxReferralsPerUser', 'max_referrals_per_user') ?? 0,
    ),
    maxEarningsPerUser: String(
      pickValue<string | number>(payload, 'maxEarningsPerUser', 'max_earnings_per_user') ?? '0',
    ),
    maxWalletUsagePercent: String(
      pickValue<string | number>(payload, 'maxWalletUsagePercent', 'max_wallet_usage_percent') ?? '0',
    ),
    testMode: Boolean(pickValue<boolean>(payload, 'testMode', 'test_mode')),
  }
}

function normalizeReferralAnalytics(payload: Record<string, unknown>): AdminReferralAnalytics {
  return {
    totalReferralsSent: Number(
      pickValue<number | string>(payload, 'totalReferralsSent', 'total_referrals_sent') ?? 0,
    ),
    totalSignedUp: Number(
      pickValue<number | string>(payload, 'totalSignedUp', 'total_signed_up') ?? 0,
    ),
    successfulConversions: Number(
      pickValue<number | string>(payload, 'successfulConversions', 'successful_conversions') ?? 0,
    ),
    referredRevenue: String(
      pickValue<string | number>(payload, 'referredRevenue', 'referred_revenue') ?? '0',
    ),
    totalRewardsDistributed: String(
      pickValue<string | number>(payload, 'totalRewardsDistributed', 'total_rewards_distributed') ?? '0',
    ),
    pendingRewardsAmount: String(
      pickValue<string | number>(payload, 'pendingRewardsAmount', 'pending_rewards_amount') ?? '0',
    ),
  }
}

function normalizeReferralList(payload: Record<string, unknown>): AdminReferralListResult {
  const rawItems = Array.isArray(payload.items) ? payload.items : []
  return {
    total: Number(payload.total ?? 0),
    page: Number(payload.page ?? 1),
    pageSize: Number(pickValue<number | string>(payload, 'pageSize', 'page_size') ?? 20),
    items: rawItems.map((entry) => {
      const item = entry as Record<string, unknown>
      return {
        id: Number(item.id ?? 0),
        referrerName: pickValue<string | null>(item, 'referrerName', 'referrer_name') ?? null,
        referrerEmail: pickValue<string | null>(item, 'referrerEmail', 'referrer_email') ?? null,
        referralCode: String(pickValue<string>(item, 'referralCode', 'referral_code') ?? ''),
        refereeName: pickValue<string | null>(item, 'refereeName', 'referee_name') ?? null,
        refereeMobile: pickValue<string | null>(item, 'refereeMobile', 'referee_mobile') ?? null,
        status: String(item.status ?? ''),
        rewardStatus: String(pickValue<string>(item, 'rewardStatus', 'reward_status') ?? ''),
        qualifyingOrderNo:
          pickValue<number | null>(item, 'qualifyingOrderNo', 'qualifying_order_no') ?? null,
        referrerRewardAmount: String(
          pickValue<string | number>(item, 'referrerRewardAmount', 'referrer_reward_amount') ?? '0',
        ),
        refereeRewardAmount: String(
          pickValue<string | number>(item, 'refereeRewardAmount', 'referee_reward_amount') ?? '0',
        ),
        createdAt: pickValue<string | null>(item, 'createdAt', 'created_at') ?? null,
        qualifiedAt: pickValue<string | null>(item, 'qualifiedAt', 'qualified_at') ?? null,
        rewardedAt: pickValue<string | null>(item, 'rewardedAt', 'rewarded_at') ?? null,
        rejectionReason: pickValue<string | null>(item, 'rejectionReason', 'rejection_reason') ?? null,
      }
    }),
  }
}

function normalizeWalletCreditResponse(payload: Record<string, unknown>): AdminWalletCreditResponse {
  return {
    result: String(payload.result ?? ''),
    walletAmount: String(pickValue<string | number>(payload, 'walletAmount', 'wallet_amount') ?? '0'),
    totalPoints: String(pickValue<string | number>(payload, 'totalPoints', 'total_points') ?? '0'),
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  token?: string
  body?: unknown
  query?: Record<string, string | number | boolean | undefined>
  credentials?: RequestCredentials
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_BASE_URL}${path}`)
  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })

  const country = clientCountry()
  let response: Response
  try {
    response = await fetch(url.toString(), {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(country ? { 'X-Client-Country': country } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: options.credentials ?? 'same-origin',
      signal: AbortSignal.timeout(20000),
    })
  } catch (error) {
    const networkError = new ApiError(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'The API request timed out.'
        : 'Unable to reach the API.',
      0,
    )
    if (path !== '/telemetry/client-errors') {
      void reportAdminClientError(`${options.method ?? 'GET'} ${path}`, networkError, options.token)
    }
    throw networkError
  }

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload && 'error' in payload
        ? String((payload as { error?: { message?: string } }).error?.message ?? 'Request failed')
        : `Request failed with status ${response.status}`
    const error = new ApiError(message, response.status, response.headers.get('x-request-id'))
    if (path !== '/telemetry/client-errors') {
      void reportAdminClientError(`${options.method ?? 'GET'} ${path}`, error, options.token)
    }
    throw error
  }
  return payload as T
}

type AdminOrderStreamStatus = 'connecting' | 'live' | 'reconnecting'

type AdminOrderStreamOptions = {
  token: string
  zoneCode?: string
  onOrderCreated: (event: AdminOrderCreatedEvent) => void
  onOrderUpdated?: (event: AdminOrderUpdatedEvent) => void
  onRiderUpdated?: (event: AdminRiderUpdatedEvent) => void
  onStatusChange: (status: AdminOrderStreamStatus) => void
  onAuthenticationExpired: () => void
}

function parseSseFrame(frame: string): { event: string; id: string | null; data: string } | null {
  let event = 'message'
  let id: string | null = null
  const data: string[] = []

  for (const line of frame.split('\n')) {
    if (!line || line.startsWith(':')) continue
    const separator = line.indexOf(':')
    const field = separator === -1 ? line : line.slice(0, separator)
    const value = (separator === -1 ? '' : line.slice(separator + 1)).replace(/^ /, '')
    if (field === 'event') event = value
    if (field === 'id') id = value
    if (field === 'data') data.push(value)
  }

  return data.length > 0 ? { event, id, data: data.join('\n') } : null
}

function normalizeNewOrderEvent(payload: unknown): AdminOrderCreatedEvent | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const orderNo = Number(record.order_no)
  if (!Number.isSafeInteger(orderNo) || orderNo < 1) return null
  return {
    order_no: orderNo,
    service_zone_code: typeof record.service_zone_code === 'string' ? record.service_zone_code : null,
    service_zone_name: typeof record.service_zone_name === 'string' ? record.service_zone_name : null,
    order_placed_on: typeof record.order_placed_on === 'string' ? record.order_placed_on : null,
  }
}

function normalizeOrderUpdate(payload: unknown): AdminOrderUpdatedEvent | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const orderNo = Number(record.order_no)
  if (!Number.isSafeInteger(orderNo) || orderNo < 1) return null
  return { order_no: orderNo, order_status: typeof record.order_status === 'string' ? record.order_status : null }
}

function normalizeRiderUpdate(payload: unknown): AdminRiderUpdatedEvent | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const riderUid = Number(record.rider_uid)
  if (!Number.isSafeInteger(riderUid) || riderUid < 1) return null
  const text = (key: string) => (typeof record[key] === 'string' ? (record[key] as string) : null)
  const number = (key: string) => (typeof record[key] === 'number' && Number.isFinite(record[key]) ? (record[key] as number) : null)
  return {
    rider_uid: riderUid,
    display_name: text('display_name'),
    status_cd: text('status_cd'),
    availability_status: text('availability_status'),
    latitude: number('latitude'),
    longitude: number('longitude'),
    location_updated_at: text('location_updated_at'),
  }
}

/**
 * Opens a bearer-authenticated SSE connection. Native EventSource cannot attach
 * an Authorization header, so fetch keeps the token out of query strings and
 * still consumes the standard text/event-stream protocol.
 */
export function connectAdminOrderStream(options: AdminOrderStreamOptions): () => void {
  const controller = new AbortController()
  let stopped = false
  let lastEventId: string | null = null

  const pause = (milliseconds: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, milliseconds)
    })

  const readConnection = async () => {
    const url = new URL(`${API_BASE_URL}/admin/orders/stream`)
    if (options.zoneCode) url.searchParams.set('zoneCode', options.zoneCode)
    const response = await fetch(url.toString(), {
      headers: {
        Accept: 'text/event-stream',
        Authorization: `Bearer ${options.token}`,
        ...(lastEventId ? { 'Last-Event-ID': lastEventId } : {}),
      },
      credentials: 'omit',
      signal: controller.signal,
    })
    if (!response.ok) {
      if (response.status === 401) {
        stopped = true
        options.onAuthenticationExpired()
        return
      }
      throw new ApiError('Real-time order alerts are temporarily unavailable.', response.status, response.headers.get('x-request-id'))
    }
    if (!response.body) {
      throw new ApiError('The real-time order stream did not start.', response.status, response.headers.get('x-request-id'))
    }

    options.onStatusChange('live')
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    try {
      while (!stopped) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
        let frameBoundary = buffer.indexOf('\n\n')
        while (frameBoundary !== -1) {
          const frame = parseSseFrame(buffer.slice(0, frameBoundary))
          buffer = buffer.slice(frameBoundary + 2)
          frameBoundary = buffer.indexOf('\n\n')
          if (!frame) continue
          if (frame.id) lastEventId = frame.id
          try {
            const data: unknown = JSON.parse(frame.data)
            if (frame.event === 'order.created') {
              const orderEvent = normalizeNewOrderEvent(data)
              if (orderEvent) options.onOrderCreated(orderEvent)
            } else if (frame.event === 'order.updated') {
              const update = normalizeOrderUpdate(data)
              if (update) options.onOrderUpdated?.(update)
            } else if (frame.event === 'rider.updated') {
              const update = normalizeRiderUpdate(data)
              if (update) options.onRiderUpdated?.(update)
            }
          } catch {
            // A malformed realtime message is ignored; regular polling still reconciles orders.
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
    if (!stopped) {
      throw new Error('The real-time order stream ended.')
    }
  }

  const run = async () => {
    let reconnectDelayMs = 1_000
    while (!stopped) {
      options.onStatusChange(lastEventId ? 'reconnecting' : 'connecting')
      try {
        await readConnection()
        reconnectDelayMs = 1_000
      } catch {
        if (stopped) return
        options.onStatusChange('reconnecting')
        await pause(reconnectDelayMs)
        reconnectDelayMs = Math.min(reconnectDelayMs * 2, 15_000)
      }
    }
  }

  void run()
  return () => {
    stopped = true
    controller.abort()
  }
}

export async function loginAdminWithGoogleIdToken(idToken: string): Promise<AdminSession> {
  return request<AdminSession>('/admin/auth/google/login', {
    method: 'POST',
    body: { idToken },
  })
}

export async function completeAdminGoogleRedirectLogin(): Promise<AdminSession> {
  return request<AdminSession>('/admin/auth/google/redirect/session', {
    credentials: 'include',
  })
}

export async function loginAdminWithMockGoogleProfile(email: string, givenName: string, familyName: string): Promise<AdminSession> {
  return request<AdminSession>('/admin/auth/google/login', {
    method: 'POST',
    body: {
      google_profile: {
        email,
        given_name: givenName,
        family_name: familyName,
        sub: `admin-${email}-${Date.now()}`,
        email_verified: true,
      },
    },
  })
}

export async function authorizeMcp(
  token: string,
  redirectUri: string,
  codeChallenge: string,
): Promise<{ code: string; expires_in: number }> {
  return request<{ code: string; expires_in: number }>('/admin/auth/mcp/authorize', {
    method: 'POST',
    token,
    body: { redirect_uri: redirectUri, code_challenge: codeChallenge, code_challenge_method: 'S256' },
  })
}

export async function requestAdminOtp(mobileNo: string): Promise<{ otp: string | null }> {
  return request<{ otp: string | null }>('/admin/auth/otp/request', {
    method: 'POST',
    body: { mobile_no: mobileNo },
  })
}

export async function verifyAdminOtp(mobileNo: string, otp: string): Promise<AdminSession> {
  return request<AdminSession>('/admin/auth/otp/verify', {
    method: 'POST',
    body: { mobile_no: mobileNo, otp },
  })
}

export async function getAdministrators(token: string): Promise<AdminAdministratorResult> {
  return request<AdminAdministratorResult>('/admin/administrators', { token })
}

export async function grantAdministrator(
  token: string,
  payload: { fullName: string; emailAddress: string; mobileNo?: string },
): Promise<AdminAdministrator> {
  return request<AdminAdministrator>('/admin/administrators', {
    method: 'POST',
    token,
    body: payload,
  })
}

export async function revokeAdministrator(token: string, userId: number): Promise<AdminAdministrator> {
  return request<AdminAdministrator>(`/admin/administrators/${userId}`, {
    method: 'DELETE',
    token,
  })
}

export async function getDashboard(
  token: string,
  query: { zoneCode?: string } = {},
): Promise<AdminDashboard> {
  return request<AdminDashboard>('/admin/dashboard', { token, query })
}

export async function getOrderHistory(
  token: string,
  query: { zoneCode?: string; days?: number } = {},
): Promise<AdminOrderHistory> {
  return request<AdminOrderHistory>('/admin/order-history', { token, query })
}

export async function getProvisionedMerchants(token: string): Promise<AdminMerchantProfile[]> {
  return request<AdminMerchantProfile[]>('/admin/merchants', { token })
}

export async function getProductMerchantAssignments(
  token: string,
): Promise<AdminProductMerchantAssignment[]> {
  return request<AdminProductMerchantAssignment[]>('/admin/merchants/products/assignments', { token })
}

export async function createCatalogProduct(
  token: string,
  payload: {
    productCode: string
    productName: string
    categoryName: string
    price: string
    imageUrl?: string
    description?: string
  },
): Promise<AdminCatalogProduct> {
  return request<AdminCatalogProduct>('/admin/catalog/products', {
    method: 'POST',
    token,
    body: {
      product_code: payload.productCode,
      product_type_cd: 'PRODUCT',
      product_des: payload.productName,
      category_des: payload.categoryName,
      information_1: payload.description || undefined,
      charge_definition: [
        {
          charge_type_cd: 'ONETIME',
          charge_ver: 1,
          charge_amount: payload.price,
        },
      ],
      product_images: payload.imageUrl
        ? [{ url: payload.imageUrl, category_description: 'IMAGE' }]
        : [],
      product_labels: [],
    },
  })
}

export async function uploadProductImage(
  token: string,
  payload: { productCode: string; file: File },
): Promise<{ url: string }> {
  const form = new FormData()
  form.append('product_code', payload.productCode)
  form.append('file', payload.file)

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/admin/catalog/product-images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      credentials: 'same-origin',
      signal: AbortSignal.timeout(30000),
    })
  } catch (error) {
    const networkError = new ApiError(
      error instanceof DOMException && error.name === 'TimeoutError'
        ? 'The image upload timed out.'
        : 'Unable to reach the API.',
      0,
    )
    void reportAdminClientError('POST /admin/catalog/product-images', networkError, token)
    throw networkError
  }

  const responsePayload = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      typeof responsePayload === 'object' && responsePayload && 'error' in responsePayload
        ? String((responsePayload as { error?: { message?: string } }).error?.message ?? 'Upload failed')
        : `Upload failed with status ${response.status}`
    const error = new ApiError(message, response.status, response.headers.get('x-request-id'))
    void reportAdminClientError('POST /admin/catalog/product-images', error, token)
    throw error
  }
  return responsePayload as { url: string }
}

export async function assignProductToMerchant(
  token: string,
  productCode: string,
  payload: {
    merchantUid: number
    prepTimeMinutes: number
    activeYn?: 'Y' | 'N'
    priceOverride?: string
  },
): Promise<AdminProductMerchantAssignment> {
  return request<AdminProductMerchantAssignment>(
    `/admin/merchants/products/${encodeURIComponent(productCode.toUpperCase())}`,
    {
      method: 'PUT',
      token,
      body: {
        merchant_uid: payload.merchantUid,
        prep_time_minutes: payload.prepTimeMinutes,
        active_yn: payload.activeYn ?? 'Y',
        price_override: payload.priceOverride || undefined,
      },
    },
  )
}

export async function bulkAssignProductsToMerchant(
  token: string,
  payload: { merchantUid: number; productCodes: string[]; prepTimeMinutes: number },
): Promise<AdminProductMerchantAssignment[]> {
  return request<AdminProductMerchantAssignment[]>('/admin/merchants/products/bulk-assign', {
    method: 'POST',
    token,
    body: {
      merchant_uid: payload.merchantUid,
      assignments: payload.productCodes.map((productCode) => ({
        product_code: productCode.toUpperCase(),
        prep_time_minutes: payload.prepTimeMinutes,
      })),
    },
  })
}

export async function provisionMerchant(
  token: string,
  payload: {
    emailAddress: string
    firstName: string
    lastName?: string
    mobileNo?: string
    password?: string
    displayName: string
    fssaiRegistrationNo: string
    pickupGroupCode?: string
    kitchenType: 'IN_HOUSE' | 'VENDOR'
    locationLabel?: string
    defaultPrepMinutes: number
  },
): Promise<AdminMerchantProfile> {
  return request<AdminMerchantProfile>('/admin/merchants', {
    method: 'POST',
    token,
    body: {
      email_address: payload.emailAddress,
      first_name: payload.firstName,
      last_name: payload.lastName || undefined,
      mobile_no: payload.mobileNo || undefined,
      password: payload.password || undefined,
      display_name: payload.displayName,
      fssai_registration_no: payload.fssaiRegistrationNo,
      pickup_group_code: payload.pickupGroupCode || undefined,
      kitchen_type: payload.kitchenType,
      location_label: payload.locationLabel || undefined,
      default_prep_minutes: payload.defaultPrepMinutes,
    },
  })
}

export async function setMerchantCoverageZones(
  token: string,
  merchantUid: number,
  zoneCodes: string[],
): Promise<AdminMerchantProfile> {
  return request<AdminMerchantProfile>(
    `/admin/merchants/${encodeURIComponent(String(merchantUid))}/coverage-zones`,
    {
      method: 'PUT',
      token,
      body: { zone_codes: zoneCodes },
    },
  )
}

export async function listServiceZones(): Promise<AdminServiceZone[]> {
  return request<AdminServiceZone[]>('/service-zones')
}

export async function listProductSubmissions(
  token: string,
  status: string = 'PENDING_APPROVAL',
): Promise<AdminProductSubmission[]> {
  return request<AdminProductSubmission[]>('/admin/product-submissions', {
    token,
    query: { status },
  })
}

export async function approveProductSubmission(
  token: string,
  productCode: string,
  overrides: {
    productDes?: string
    categoryDes?: string
    price?: string
    prepTimeMinutes?: number
    imageUrl?: string
  },
): Promise<AdminProductSubmission> {
  return request<AdminProductSubmission>(
    `/admin/product-submissions/${encodeURIComponent(productCode)}/approve`,
    {
      method: 'POST',
      token,
      body: {
        product_des: overrides.productDes || undefined,
        category_des: overrides.categoryDes || undefined,
        price: overrides.price || undefined,
        prep_time_minutes: overrides.prepTimeMinutes || undefined,
        image_url: overrides.imageUrl || undefined,
      },
    },
  )
}

export async function rejectProductSubmission(
  token: string,
  productCode: string,
  reason: string,
): Promise<AdminProductSubmission> {
  return request<AdminProductSubmission>(
    `/admin/product-submissions/${encodeURIComponent(productCode)}/reject`,
    {
      method: 'POST',
      token,
      body: { reason: reason || undefined },
    },
  )
}

export async function searchOrders(
  token: string,
  query: {
    page?: number
    pageSize?: number
    query?: string
    status?: string
    zoneCode?: string
    statusGroup?: AdminOrderStatusGroup
    attention?: boolean
    placedFrom?: string
    placedTo?: string
    paymentStatus?: string
    riderUid?: number
    merchantUid?: number
    sort?: 'NEWEST' | 'OLDEST'
  } = {},
): Promise<AdminOrderSearchResult> {
  return request<AdminOrderSearchResult>('/admin/orders', {
    token,
    query,
  })
}

export async function getOrderDetail(token: string, woNo: number): Promise<AdminOrderDetail> {
  return request<AdminOrderDetail>(`/admin/orders/${woNo}`, { token })
}

export async function getOrderActivity(token: string, woNo: number): Promise<AdminOrderActivity[]> {
  return request<AdminOrderActivity[]>(`/admin/orders/${woNo}/activity`, { token })
}

export async function updateOrderStatus(
  token: string,
  woNo: number,
  payload: { orderStatus: string; riderUid?: number | null; note?: string },
): Promise<{ result: string; parent_order_no: number }> {
  return request<{ result: string; parent_order_no: number }>(`/admin/orders/${woNo}/status`, {
    method: 'PUT',
    token,
    body: {
      order_status: payload.orderStatus,
      riderUid: payload.riderUid ?? undefined,
      note: payload.note,
    },
  })
}

export async function getRiders(token: string, liveOnly = false): Promise<AdminRiderListResult> {
  return request<AdminRiderListResult>(liveOnly ? '/admin/riders/live' : '/admin/riders', { token })
}

export async function provisionRider(
  token: string,
  payload: {
    emailAddress: string
    firstName: string
    lastName?: string
    mobileNo?: string
    password?: string
    vehicleType: string
    defaultPayoutAmount: string
    serviceZoneCodes: string[]
  },
): Promise<AdminRiderProfile> {
  return request<AdminRiderProfile>('/admin/riders', {
    method: 'POST',
    token,
    body: {
      email_address: payload.emailAddress.trim().toLowerCase(),
      first_name: payload.firstName.trim(),
      last_name: payload.lastName?.trim() || undefined,
      mobile_no: payload.mobileNo?.trim() || undefined,
      password: payload.password || undefined,
      vehicle_type: payload.vehicleType,
      default_payout_amount: payload.defaultPayoutAmount,
      serviceZoneCodes: payload.serviceZoneCodes,
    },
  })
}

export async function updateRider(
  token: string,
  riderUid: number,
  payload: {
    emailAddress: string
    firstName: string
    lastName?: string
    mobileNo?: string
    password?: string
    vehicleType: string
    defaultPayoutAmount: string
    serviceZoneCodes: string[]
  },
): Promise<AdminRiderProfile> {
  // Fields left blank are cleared (last name, mobile) or unchanged (password).
  return request<AdminRiderProfile>(`/admin/riders/${encodeURIComponent(String(riderUid))}`, {
    method: 'PUT',
    token,
    body: {
      email_address: payload.emailAddress.trim().toLowerCase(),
      first_name: payload.firstName.trim(),
      last_name: payload.lastName?.trim() || null,
      mobile_no: payload.mobileNo?.replace(/\s+/g, '') || null,
      password: payload.password || undefined,
      vehicle_type: payload.vehicleType,
      default_payout_amount: payload.defaultPayoutAmount,
      serviceZoneCodes: payload.serviceZoneCodes,
    },
  })
}

export async function getRiderSettlement(token: string, riderUid: number): Promise<AdminRiderSettlementView> {
  return request<AdminRiderSettlementView>(`/admin/riders/${encodeURIComponent(String(riderUid))}/settlement`, { token })
}

/** How a payment was made and when: what every settlement records, rider or merchant. */
export type SettlementPayment = {
  paymentMethod: SettlementMethod
  /** UPI or bank transaction number; required for UPI and bank transfers. */
  reference?: string
  /** YYYY-MM-DD, India time. */
  paidOn: string
  note?: string
}

function settlementPaymentBody(payment: SettlementPayment) {
  return {
    payment_method: payment.paymentMethod,
    reference: payment.reference?.trim() || null,
    paid_on: payment.paidOn,
    note: payment.note?.trim() || null,
  }
}

/** Settles everything pending for the rider. Refused (409) if the net changed since it was reviewed. */
export async function settleRider(
  token: string,
  riderUid: number,
  settlement: SettlementPayment & { expectedNetAmount: string },
): Promise<AdminRiderSettlementView> {
  return request<AdminRiderSettlementView>(`/admin/riders/${encodeURIComponent(String(riderUid))}/settlements`, {
    method: 'POST',
    token,
    body: { ...settlementPaymentBody(settlement), expected_net_amount: settlement.expectedNetAmount },
  })
}

export async function updateRiderStatus(
  token: string,
  riderUid: number,
  status: 'ACTIVE' | 'SUSPENDED',
): Promise<AdminRiderProfile> {
  return request<AdminRiderProfile>(`/admin/riders/${encodeURIComponent(String(riderUid))}/status`, {
    method: 'PUT',
    token,
    body: { statusCd: status },
  })
}

export async function getMerchantPayouts(
  token: string,
  query: { page?: number; pageSize?: number; query?: string } = {},
): Promise<AdminMerchantPayoutSummaryResult> {
  return request<AdminMerchantPayoutSummaryResult>('/admin/merchants/payouts', {
    token,
    query,
  })
}

export async function getMerchantPayoutDetail(token: string, merchantUid: number): Promise<AdminMerchantPayoutDetail> {
  return request<AdminMerchantPayoutDetail>(`/admin/merchants/${merchantUid}/payouts`, { token })
}

/**
 * Records a payment to a kitchen for exactly these kitchen tickets. Refused (409) if any of them
 * was settled or changed since the list was reviewed; orders completed since stay pending.
 */
export async function settleMerchant(
  token: string,
  merchantUid: number,
  settlement: SettlementPayment & { woNos: number[]; expectedAmount: string },
): Promise<AdminMerchantPayoutDetail> {
  return request<AdminMerchantPayoutDetail>(`/admin/merchants/${encodeURIComponent(String(merchantUid))}/settlements`, {
    method: 'POST',
    token,
    body: { ...settlementPaymentBody(settlement), wo_nos: settlement.woNos, expected_amount: settlement.expectedAmount },
  })
}

export async function getReferralConfig(token: string): Promise<AdminReferralConfig> {
  const payload = await request<Record<string, unknown>>('/admin/referrals/config', { token })
  return normalizeReferralConfig(payload)
}

export async function updateReferralConfig(
  token: string,
  payload: {
    enabled: boolean
    startAt: string | null
    endAt: string | null
    referrerRewardPoints: string
    refereeRewardPoints: string
    pointsToCurrencyRate: string
    minimumOrderValue: string
    maxReferralsPerUser: number
    maxEarningsPerUser: string
    maxWalletUsagePercent: string
    testMode: boolean
  },
): Promise<AdminReferralConfig> {
  const responsePayload = await request<Record<string, unknown>>('/admin/referrals/config', {
    method: 'PUT',
    token,
    body: payload,
  })
  return normalizeReferralConfig(responsePayload)
}

export async function getReferralAnalytics(token: string): Promise<AdminReferralAnalytics> {
  const payload = await request<Record<string, unknown>>('/admin/referrals/analytics', { token })
  return normalizeReferralAnalytics(payload)
}

export async function getReferralList(
  token: string,
  query: {
    page?: number
    pageSize?: number
    query?: string
    status?: string
    rewardStatus?: string
  } = {},
): Promise<AdminReferralListResult> {
  const payload = await request<Record<string, unknown>>('/admin/referrals', {
    token,
    query,
  })
  return normalizeReferralList(payload)
}

export async function runReferralTest(
  token: string,
  payload: {
    mode: string
    refereeUserId: number
    referralCode?: string
    deviceId?: string
    qualifyingOrderNo?: number
  },
): Promise<{ result: string }> {
  return request<{ result: string }>('/admin/referrals/test', {
    method: 'POST',
    token,
    body: payload,
  })
}

export async function creditReferralWallet(
  token: string,
  payload: { userId: number; pointsAmount: string; note?: string },
): Promise<AdminWalletCreditResponse> {
  const responsePayload = await request<Record<string, unknown>>('/admin/referrals/wallet-credit', {
    method: 'POST',
    token,
    body: payload,
  })
  return normalizeWalletCreditResponse(responsePayload)
}

export async function getObservabilitySummary(
  token: string,
  hours = 24,
): Promise<ObservabilitySummary> {
  return request<ObservabilitySummary>('/admin/observability/summary', {
    token,
    query: { hours },
  })
}

export async function getOperationalEvents(
  token: string,
  query: {
    page?: number
    pageSize?: number
    query?: string
    category?: 'ERROR' | 'SECURITY' | 'AUTH'
    severity?: string
    source?: string
    eventType?: string
    countryCode?: string
  },
): Promise<OperationalEventResult> {
  return request<OperationalEventResult>('/admin/observability/events', {
    token,
    query,
  })
}

export async function getDispatchIncidents(
  token: string,
  query: { page?: number; pageSize?: number; status?: string } = {},
): Promise<DispatchIncidentResult> {
  return request<DispatchIncidentResult>('/admin/dispatch/incidents', { token, query })
}

export async function acknowledgeDispatchIncident(token: string, incidentId: number): Promise<DispatchIncident> {
  return request<DispatchIncident>(`/admin/dispatch/incidents/${incidentId}/acknowledge`, {
    method: 'POST',
    token,
  })
}

/** Closes an incident nothing clears by itself, such as a declined order once the customer, refund and rider are sorted. */
export async function resolveDispatchIncident(token: string, incidentId: number, note: string | null): Promise<DispatchIncident> {
  return request<DispatchIncident>(`/admin/dispatch/incidents/${incidentId}/resolve`, {
    method: 'POST',
    token,
    body: { note },
  })
}

export async function getPartnerCompliance(token: string): Promise<AdminPartnerComplianceItem[]> {
  return request<AdminPartnerComplianceItem[]>('/admin/partner-compliance', { token })
}

export async function reviewPartnerComplianceDocument(
  token: string,
  documentId: number,
  statusCd: 'VERIFIED' | 'REJECTED',
  rejectionReason?: string,
): Promise<AdminPartnerComplianceItem> {
  return request<AdminPartnerComplianceItem>(`/admin/partner-compliance/${documentId}`, {
    method: 'PUT',
    token,
    body: { statusCd, rejectionReason },
  })
}

export async function getPartnerComplianceReviewUrl(token: string, documentId: number): Promise<string> {
  const result = await request<{ url: string }>(`/admin/partner-compliance/${documentId}/review-url`, { token })
  return result.url
}

export async function getSearchAnalytics(
  token: string,
  query: {
    from?: string
    to?: string
    zoneCode?: string
    outcome?: string
    q?: string
    limit?: number
  } = {},
): Promise<SearchAnalyticsSummary> {
  return request<SearchAnalyticsSummary>('/admin/search-analytics', {
    token,
    query: {
      from: query.from,
      to: query.to,
      zoneCode: query.zoneCode,
      outcome: query.outcome,
      q: query.q,
      limit: query.limit ?? 50,
    },
  })
}

export async function getOperations(token: string): Promise<AdminOperations> {
  return request<AdminOperations>('/admin/operations', { token })
}

export async function setZoneOrdering(
  token: string,
  zoneCode: string,
  payload: { ordering_open: boolean; closed_message?: string | null; reopens_at?: string | null },
): Promise<AdminOperations> {
  return request<AdminOperations>(`/admin/operations/zones/${encodeURIComponent(zoneCode)}`, {
    method: 'PUT',
    token,
    body: payload,
  })
}

export async function createAnnouncement(token: string, payload: AnnouncementInput): Promise<AdminOperations> {
  return request<AdminOperations>('/admin/operations/announcements', { method: 'POST', token, body: payload })
}

export async function updateAnnouncement(
  token: string,
  id: number,
  payload: AnnouncementInput,
): Promise<AdminOperations> {
  return request<AdminOperations>(`/admin/operations/announcements/${id}`, { method: 'PUT', token, body: payload })
}

export async function deleteAnnouncement(token: string, id: number): Promise<AdminOperations> {
  return request<AdminOperations>(`/admin/operations/announcements/${id}`, { method: 'DELETE', token })
}

function decimalText(value: unknown): string {
  return value === null || value === undefined || value === '' ? '0.00' : String(value)
}

/** Money and rates as decimal strings and GST as a boolean, whichever way the API spells them. */
function normalizeCheckoutCharges(payload: AdminCheckoutCharges): AdminCheckoutCharges {
  const gst = payload.gst_enabled as unknown
  return {
    ...payload,
    platform_fee: decimalText(payload.platform_fee),
    default_packaging_fee: decimalText(payload.default_packaging_fee),
    gst_enabled: gst === true || gst === 'Y',
    food_gst_rate: decimalText(payload.food_gst_rate),
    fees_gst_rate: decimalText(payload.fees_gst_rate),
    delivery_gst_rate: decimalText(payload.delivery_gst_rate),
    updated_at: payload.updated_at ?? null,
    updated_by: payload.updated_by ?? null,
    zones: (payload.zones ?? []).map((zone) => ({
      ...zone,
      delivery_fee: zone.delivery_fee === null || zone.delivery_fee === undefined ? null : String(zone.delivery_fee),
    })),
  }
}

export async function getCheckoutCharges(token: string): Promise<AdminCheckoutCharges> {
  return normalizeCheckoutCharges(await request<AdminCheckoutCharges>('/admin/checkout-charges', { token }))
}

export async function updateCheckoutCharges(token: string, payload: CheckoutChargesInput): Promise<AdminCheckoutCharges> {
  return normalizeCheckoutCharges(
    await request<AdminCheckoutCharges>('/admin/checkout-charges', { method: 'PUT', token, body: payload }),
  )
}

export async function getMerchant(token: string, merchantUid: number): Promise<AdminMerchantProfile> {
  return request<AdminMerchantProfile>(`/admin/merchants/${merchantUid}`, { token })
}

export async function updateMerchant(
  token: string,
  merchantUid: number,
  payload: MerchantUpdateInput,
): Promise<AdminMerchantProfile> {
  return request<AdminMerchantProfile>(`/admin/merchants/${merchantUid}`, { method: 'PUT', token, body: payload })
}

export async function getMerchantMembers(token: string, merchantUid: number): Promise<AdminMerchantMember[]> {
  return request<AdminMerchantMember[]>(`/admin/merchants/${merchantUid}/members`, { token })
}

export async function addMerchantMember(
  token: string,
  merchantUid: number,
  payload: MerchantMemberInput,
): Promise<AdminMerchantMember[]> {
  return request<AdminMerchantMember[]>(`/admin/merchants/${merchantUid}/members`, { method: 'POST', token, body: payload })
}

export async function updateMerchantMember(
  token: string,
  merchantUid: number,
  userId: number,
  payload: { role_cd?: MerchantMemberRole; make_primary?: boolean },
): Promise<AdminMerchantMember[]> {
  return request<AdminMerchantMember[]>(`/admin/merchants/${merchantUid}/members/${userId}`, {
    method: 'PUT',
    token,
    body: payload,
  })
}

export async function removeMerchantMember(
  token: string,
  merchantUid: number,
  userId: number,
): Promise<AdminMerchantMember[]> {
  return request<AdminMerchantMember[]>(`/admin/merchants/${merchantUid}/members/${userId}`, { method: 'DELETE', token })
}

export async function getMerchantMenu(token: string, merchantUid: number): Promise<AdminMerchantMenuItem[]> {
  return request<AdminMerchantMenuItem[]>(`/admin/merchants/${merchantUid}/products`, { token })
}

export async function removeMerchantMenuItem(
  token: string,
  merchantUid: number,
  productCode: string,
): Promise<AdminMerchantMenuItem[]> {
  return request<AdminMerchantMenuItem[]>(
    `/admin/merchants/${merchantUid}/products/${encodeURIComponent(productCode)}`,
    { method: 'DELETE', token },
  )
}

export async function searchCatalogProducts(
  token: string,
  query: string,
  limit = 50,
): Promise<AdminCatalogProductRow[]> {
  return request<AdminCatalogProductRow[]>('/admin/catalog/products/search', {
    token,
    query: { query: query.trim() || undefined, limit },
  })
}

export async function listAccountingEntities(
  token: string,
  limit = 100,
  offset = 0,
): Promise<AdminAccountingEntity[]> {
  return request<AdminAccountingEntity[]>('/admin/accounting/entities', { token, query: { limit, offset } })
}

export async function createAccountingEntity(
  token: string,
  payload: AccountingEntityInput,
): Promise<AdminAccountingEntity> {
  return request<AdminAccountingEntity>('/admin/accounting/entities', { method: 'POST', token, body: payload })
}

export async function listAccountingRegistrations(
  token: string,
  entityId?: number,
  limit = 100,
  offset = 0,
): Promise<AdminAccountingRegistration[]> {
  return request<AdminAccountingRegistration[]>('/admin/accounting/registrations', {
    token,
    query: { entity_id: entityId, limit, offset },
  })
}

export async function createAccountingRegistration(
  token: string,
  payload: AccountingRegistrationInput,
): Promise<AdminAccountingRegistration> {
  return request<AdminAccountingRegistration>('/admin/accounting/registrations', { method: 'POST', token, body: payload })
}

/** Null means this offer has no explicit accounting profile yet. */
export async function getAccountingOfferProfile(
  token: string,
  assignmentId: number,
): Promise<AdminAccountingOfferProfile | null> {
  return request<AdminAccountingOfferProfile | null>(`/admin/accounting/offers/${assignmentId}`, { token })
}

/** Creates a new preview revision; it does not change customer charges or merchant payouts. */
export async function updateAccountingOfferProfile(
  token: string,
  assignmentId: number,
  payload: AccountingOfferProfileInput,
): Promise<AdminAccountingOfferProfile> {
  return request<AdminAccountingOfferProfile>(`/admin/accounting/offers/${assignmentId}`, {
    method: 'PUT',
    token,
    body: payload,
  })
}

/** A kitchen's dishes with customer price and current terms, plus the legal entities terms need. */
export async function getMerchantOffers(token: string, merchantUid: number): Promise<AdminMerchantOffers> {
  return request<AdminMerchantOffers>(`/admin/accounting/merchants/${merchantUid}/offers`, { token })
}

/** GST invoices issued in an India-time month (YYYY-MM), and completed taxed orders missing one. */
export async function getTaxInvoiceMonth(token: string, month: string): Promise<AdminTaxInvoiceMonth> {
  return request<AdminTaxInvoiceMonth>('/admin/accounting/invoices', { token, query: { month } })
}

/** The month's invoices as CSV for the accountant: one row per invoice and GST rate. */
export async function downloadTaxInvoiceCsv(token: string, month: string): Promise<Blob> {
  const url = new URL(`${API_BASE_URL}/admin/accounting/invoices.csv`)
  url.searchParams.set('month', month)
  const response = await fetch(url.toString(), {
    headers: { Accept: 'text/csv', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new ApiError(`Download failed with status ${response.status}`, response.status)
  return response.blob()
}

/** The PDF the customer downloads for an order (or kitchen ticket); 404 when it has no invoice. */
export async function downloadOrderInvoicePdf(token: string, orderNo: number): Promise<Blob> {
  const response = await fetch(`${API_BASE_URL}/admin/accounting/orders/${orderNo}/invoices.pdf`, {
    headers: { Accept: 'application/pdf', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30000),
  })
  if (response.status === 404) throw new ApiError(`Order ${orderNo} has no tax invoice.`, 404)
  if (!response.ok) throw new ApiError(`Download failed with status ${response.status}`, response.status)
  return response.blob()
}

export async function getOrderAccounting(token: string, orderNo: number): Promise<AdminOrderAccounting> {
  return request<AdminOrderAccounting>(`/admin/accounting/orders/${orderNo}`, { token })
}

export async function cancelOrder(
  token: string,
  orderNo: number,
  payload: { reasonCd?: string; note?: string },
): Promise<CancelOrderResponse> {
  return request<CancelOrderResponse>(`/admin/orders/${orderNo}/cancel`, {
    method: 'POST',
    token,
    body: { reason_cd: payload.reasonCd, note: payload.note },
  })
}

export async function getPayment(token: string, paymentId: number): Promise<AdminPaymentView> {
  return request<AdminPaymentView>(`/admin/payments/${paymentId}`, { token })
}

export async function getPaymentExceptions(token: string): Promise<PaymentExceptionsResult> {
  return request<PaymentExceptionsResult>('/admin/payments/exceptions', { token })
}

export async function refundPayment(
  token: string,
  paymentId: number,
  payload: { amount?: string; includeWallet: boolean; reasonCd: string; note?: string; idempotencyKey?: string },
): Promise<RefundView> {
  return request<RefundView>(`/admin/payments/${paymentId}/refunds`, {
    method: 'POST',
    token,
    body: {
      amount: payload.amount,
      include_wallet: payload.includeWallet,
      reason_cd: payload.reasonCd,
      note: payload.note,
      idempotency_key: payload.idempotencyKey,
    },
  })
}

// Support tickets (app/api/routes/support.py). Only an administrator closes or reopens a ticket.

export async function getSupportSummary(token: string): Promise<AdminSupportCounts> {
  return request<AdminSupportCounts>('/admin/support/summary', { token })
}

export async function listSupportTickets(
  token: string,
  params: { status: SupportTicketFilter; query?: string; page: number; pageSize: number },
): Promise<AdminSupportTicketList> {
  return request<AdminSupportTicketList>('/admin/support/tickets', { token, query: params })
}

export async function getSupportTicket(token: string, ticketId: number): Promise<AdminSupportTicketDetail> {
  return request<AdminSupportTicketDetail>(`/admin/support/tickets/${ticketId}`, { token })
}

export async function replyToSupportTicket(token: string, ticketId: number, message: string): Promise<AdminSupportTicketDetail> {
  return request<AdminSupportTicketDetail>(`/admin/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    token,
    body: { message },
  })
}

export async function closeSupportTicket(token: string, ticketId: number, resolutionNote: string): Promise<AdminSupportTicketDetail> {
  return request<AdminSupportTicketDetail>(`/admin/support/tickets/${ticketId}/close`, {
    method: 'POST',
    token,
    body: { resolution_note: resolutionNote },
  })
}

export async function reopenSupportTicket(token: string, ticketId: number): Promise<AdminSupportTicketDetail> {
  return request<AdminSupportTicketDetail>(`/admin/support/tickets/${ticketId}/reopen`, { method: 'POST', token })
}

export async function getSupportSettings(token: string): Promise<AdminSupportSettings> {
  return request<AdminSupportSettings>('/admin/support/settings', { token })
}

export async function updateSupportSettings(token: string, payload: SupportSettingsInput): Promise<AdminSupportSettings> {
  return request<AdminSupportSettings>('/admin/support/settings', { method: 'PUT', token, body: payload })
}
