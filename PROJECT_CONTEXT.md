# Easy Subscription Admin PWA - Project Context

Last refreshed: 2026-08-16

Baseline before observability work: `ef2c4e4` - Add referral admin campaign tools
Open PRs checked: none

## Role

This is the React + TypeScript admin operations dashboard for Cravix. It lets an operator monitor the platform from one control tower: order search/intervention, zone load, live rider visibility, merchant payout reconciliation, and referral campaign controls.

## Important Note

The source is admin-specific: `src/App.tsx`, `src/features/observability`, `src/lib/api.ts`, `src/lib/types.ts`, public `admin-*` assets, and browser storage keys under `cravix-admin/*`.

## Stack

- React 19
- TypeScript
- Vite
- CSS in `src/App.css` and `src/index.css`
- Browser Google Identity Services when `VITE_GOOGLE_CLIENT_ID` is set

## Key Files

- `src/App.tsx`: full admin UI, tabs, auth, polling, filters, detail panes, forms.
- `src/lib/api.ts`: API wrapper and payload normalization.
- `src/lib/types.ts`: backend response types.
- `src/lib/storage.ts`: persisted admin session and active tab.
- `src/features/observability/ObservabilityView.tsx`: error, security, and login-country screens.
- `OBSERVABILITY.md`: frontend security, API contracts, and observability boundaries.
- `public/admin-logo.svg`, `public/admin-icon.svg`, `public/manifest.webmanifest`: PWA/admin branding.

## Backend Contracts

The app defaults to `https://easy-subscription-python-api-production.up.railway.app/api/v1` and calls:

- `/admin/auth/google/login`
- `/admin/auth/otp/request`
- `/admin/auth/otp/verify`
- `/admin/dashboard`
- `/admin/orders`
- `/admin/orders/stream`
- `/admin/orders/{woNo}`
- `/admin/orders/{woNo}/status`
- `/admin/riders` and `/admin/riders/live`
- `/admin/merchants/payouts`
- `/admin/merchants/{merchantUid}/payouts`
- `/admin/merchants/{merchantUid}/settlements`
- `/admin/riders/{riderUid}/settlement` and `/admin/riders/{riderUid}/settlements`
- `/admin/referrals/config`
- `/admin/referrals/analytics`
- `/admin/referrals`
- `/admin/referrals/test`
- `/admin/referrals/wallet-credit`
- `/admin/observability/summary`
- `/admin/observability/events`
- `/admin/support/summary`, `/admin/support/tickets`, `/admin/support/tickets/{id}` with `/messages`,
  `/close` and `/reopen`, `/admin/support/settings`
- `/telemetry/client-errors`

## Local Commands

```bash
npm install
npm run dev
npm run build
npm run lint
npm test
```

Use `.env` or `.env.local` with `VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID`, and `VITE_ALLOW_MOCK_GOOGLE` as needed.

## Change Guidance

- Keep admin workflows dense and scannable; this is an ops tool, not a marketing page.
- When adding backend fields, update `src/lib/types.ts` and normalization helpers together.
- Mock Google fallback is development-only and disabled by default.
- Keep observability pages manually refreshed; do not add high-frequency polling that creates load or audit noise.
- Order alerts use a bearer-authenticated, fetch-backed Server-Sent Events reader. Do not replace it with native `EventSource` unless authentication moves to a secure same-origin cookie: `EventSource` cannot attach the session bearer header, and tokens must never be placed in a stream URL. The client reconnects with `Last-Event-ID`; its normal 15-second polling is the deliberate fallback.
- A `401 Unauthorized` from a normal admin request or the realtime stream clears the tab-scoped session and returns the operator to sign-in. Never leave an expired token in browser storage or make the operator hunt for a logout control.

## Cravix MCP sign-in (`/connect/mcp`)

The local Cravix MCP opens `/connect/mcp?redirect_uri=…&state=…&code_challenge=…`.
`src/features/mcp/mcpConnect.ts` keeps that request in sessionStorage so it survives
the Google sign-in redirect, and `McpConnectView` asks the administrator to Allow it.
Allow calls `POST /admin/auth/mcp/authorize` and sends the browser to the loopback
`redirect_uri` with a one-time code; Cancel sends `error=access_denied`. Only
`http://127.0.0.1|localhost:<port>/callback` is accepted, here and in the backend.
Never put the access token in that redirect.

## Zones & banners (`src/features/operations/OperationsView.tsx`)

Opens/closes each zone for ordering (with the message and optional opening time customers
see) and manages customer-app banners with start/expiry. Date inputs are the browser's local
time, converted to absolute ISO timestamps before they are sent.

**Checkout charges** (`CheckoutChargesPanel.tsx`, `GET`/`PUT /admin/checkout-charges`) edits the
platform fee, default packaging charge, delivery fee per zone and the GST switch with its food and
fees rates. Save sends only the changed fields after a confirmation. The live example bill is
recomputed in `checkoutCharges.ts` in paise with half-up rounding, mirroring the backend's
`app/services/pricing.py`, which alone computes real bills; keep the two in step. A zone with no fee
of its own uses the standard DELIVERY charge, which the preview does not know, so it says so. A
merchant's own packaging charge is in the Merchants profile form (blank = the default; null clears
the override). `npm test` runs these helpers with Node's test runner (`tests/`).

## Merchants (`src/features/merchants/`)

List → workspace. `MerchantsView` lists merchants with setup gaps (no zone, empty menu, no
pickup location) and creates new ones; `MerchantWorkspace` has Menu, Team, Profile & location and
Delivery zones sections. The Menu edits price override, prep time and availability inline,
adds products from a searchable catalog (`/admin/catalog/products/search`) or creates a new
one straight onto the menu. Provisioning upserts by email, so the create form refuses an email
that already belongs to a merchant. The Catalog tab now only creates products and reviews
merchant submissions.

Team (`TeamPanel.tsx`, `/admin/merchants/{uid}/members`) lists everyone who can sign in to the
kitchen with their role, how many phones get its order alerts, and when they last signed in.
Adding an email gives that Google account access; removing it signs them out at once and turns
off their phones' alerts. The primary login (the profile's email) is always an owner and cannot
be removed; make someone else primary first. One email can belong to only one kitchen.

The merchant app is on Play closed testing, so adding a person to a kitchen's Team is not the end
of onboarding. After an add, `TeamPanel` shows `AppAccessPanel` (`src/features/onboarding/`) for
that person: put their Google email on the Play tester list, then send the invitation (WhatsApp
or copy). The phone button on each member's row shows the same steps for anyone already on the team.

## Orders (`src/features/orders/`)

`OrdersView` is a queue: it opens on **Open** orders, oldest first, with tabs and counts for
Needs attention, Completed, Cancelled and All, one search box (order #, customer, phone, email,
kitchen, rider) and Placed / Payment / Sort filters, all resolved by `GET /admin/orders`
(`statusGroup`, `attention`, `placedFrom`/`placedTo`, `paymentStatus`, `sort`). It refreshes the
open queue every 30 s while visible, and on the app's Refresh button or a new-order alert
(`refreshSignal`). Other screens open an order by setting the app's `selectedOrderNo`, which
`OrdersView` consumes once (`requestedOrderNo`), so a list refresh can no longer close it.

`OrderWorkspace` shows one order: a header with the key facts and call buttons, then one section
at a time: Overview (journey, issues linked to the section that fixes them, kitchen summary),
Kitchens (items, progress, next-step buttons), Delivery & rider (address, dispatch, rider,
assignment; riders load only when this opens), Customer & payment, and Activity (loaded on
demand). Shared formatting lives in `src/lib/format.ts`; the call button in
`src/lib/ContactAction.tsx`.

An order has one number everywhere a person sees it: the customer's (`order_no`). Each kitchen's
part is a fulfilment group whose `wo_no` keys `PUT /admin/orders/{wo_no}/status` and merchant
settlements; show it only as `kitchenTicket()` ("Kitchen ticket 178", never with a "#"). Search and
`GET /admin/orders/{n}` accept either number and return the customer's order. Merchant payout rows
carry both (`order_no` to show, `wo_no` to settle).

A kitchen can decline an order ("Can't make it"). The backend cancels the whole customer order,
flags it `KITCHEN_DECLINED` (so it sits in Needs attention), and opens a `KITCHEN_DECLINED:{wo_no}`
dispatch incident that pages admins until acknowledged. `DispatchView` shows the reason, who
declined, whether a refund is due and which rider to settle, plus the backend's follow-up steps.
Nothing closes that incident by itself: once the customer is called, refunded and the rider
settled, an operator presses "Mark followed up" (`POST /admin/dispatch/incidents/{id}/resolve`
with a note). The refund itself is still done by hand; the decline path never moves money.

## Support tickets (`src/features/support/`)

Customers raise complaints from Help & support in the customer app; this tab is where staff answer
and close them. There is no email or push for a new ticket, so the screen and the navigation count
are how one is noticed.

- `SupportView` is a queue like Orders: tabs **Open** (everything not closed), **Needs reply**,
  **Closed** and **All** with counts, and one search box (ticket number, order #, customer, phone,
  email), all resolved by `GET /admin/support/tickets`. Rows come back with the customers waiting
  longest on top and show ticket, customer, complaint type with the latest message, the customer's
  order number and status ("Needs reply", "Replied", "Closed", plus "Overdue" when nobody has replied
  inside the hours the app promises). It reloads every 30 s while visible.
- `TicketWorkspace` shows one ticket: customer with a call button, complaint, how long they have
  waited and the first-reply deadline, the linked order (opens it in Orders, where refunds are made),
  the conversation, a reply box, and **Close ticket**, which needs a resolution note. The customer
  reads both the reply and the note. A closed ticket shows **Reopen ticket** for a wrong close or a
  customer who has come back; only this dashboard (and the MCP tools) can close or reopen. It re-reads
  the ticket every 30 s so a customer's follow-up appears while it is open.
- `SupportContactsPanel` (under the queue) edits the two phone numbers and the call hours the app's
  Help & support screen shows (`GET`/`PUT /admin/support/settings`). With no number saved the app
  hides its call section. The form checks numbers with the same rule as the backend
  (`supportUtils.phoneProblem`).
- The **Support** navigation pill carries the number of tickets waiting for a reply, from
  `GET /admin/support/summary`, polled every 60 s while the tab is visible and refreshed after a reply,
  close or reopen.
- `npm test` covers the wait, deadline and phone helpers (`tests/supportTickets.test.ts`).

## Live updates (`src/lib/liveEvents.ts`)

`connectAdminOrderStream` reads `order.created`, `order.updated` and `rider.updated` from
`GET /admin/orders/stream`. `App` fans the updates out through `LiveEventsContext`; screens
subscribe with `useLiveEvent('order' | 'rider', handler)`: the orders list reloads quietly once per
burst, an open order reloads when its number arrives, and the riders list patches rows in place.
Every screen keeps its periodic refresh as the fallback: never rely on the stream alone.

## Riders (`src/features/riders/`)

List first (state tabs with counts, search, New rider), then `RiderWorkspace`: live state,
current order (opens it in Orders), recent orders (`/admin/orders?riderUid=`), profile, zones,
Suspend/Activate. Creating a rider upserts by email, so the form refuses an email already in use.
The workspace's Payouts section (`RiderPayouts.tsx`) settles earnings against cash held.

## Payouts (`src/features/payouts/`)

Rider and merchant settlements record a payment made outside Cravix, with the same fields
(`SettlementPaymentFields`): Paid on (India-time day, never in the future), Paid by, the UPI or bank
transaction number (required for UPI and bank transfers; the API refuses one already recorded on any
settlement) and a note. The Payouts tab's detail is `MerchantPayouts.tsx`: it lists the kitchen's
pending orders, and "Orders completed up to" picks the cycle being paid. It sends exactly those
kitchen tickets with their total, so orders completed meanwhile wait for the next payment, and a 409
(an order changed or was paid first) reloads the list. It loads its own detail and is not refreshed
by the dashboard poll, so the list being paid does not move underneath the admin.

## Accounting API foundations

`src/lib/api.ts` and `src/lib/types.ts` provide typed admin-only wrappers for
`/admin/accounting/entities`, `/admin/accounting/registrations`,
`/admin/accounting/offers/{assignment_id}`, and `/admin/accounting/orders/{order_no}`.
This phase adds API support only; no accounting screen is exposed yet.

Legal entities are immutable, with one operator and separate registrations for each state.
Offer profiles explicitly select OWN_KITCHEN, MARKETPLACE or RESELLER, and each update
requires the reviewed revision. A missing profile remains unconfigured; kitchen type is
never a substitute. Allocation records are PREVIEW_ONLY: they do not change GST rates,
customer bills or existing merchant payouts, and they are not tax invoices. Only an
explicit TAX_EXCLUSIVE price basis supports allocation previews; TAX_INCLUSIVE and
UNREVIEWED require further review. Order accounting returns the saved server snapshot,
or LEGACY_UNAVAILABLE for an older order; clients must not rebuild historical allocations
from today's profiles.

## Design layer

Inter (`@fontsource-variable/inter`, bundled so the CSP `font-src 'self'` holds) replaced the
Segoe UI stack, which fell back to Verdana on macOS. The last section of `App.css` sets the type
scale, control sizes, badges and cards for the whole admin; add global styling there.
