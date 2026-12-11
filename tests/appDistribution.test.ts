// Run with `npm test`. The invitation is what a new rider or kitchen member reads first.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { APP_DISTRIBUTION, inviteMessage, whatsAppInviteUrl } from '../src/lib/appDistribution.ts'

test('a rider invitation names their Google account and says the iPhone app is not ready', () => {
  const message = inviteMessage('rider', { firstName: 'Ravi', emailAddress: ' Ravi.K@Gmail.com ' })
  assert.match(message, /^Hi Ravi, welcome to Cravix Rider\./)
  assert.ok(message.includes(APP_DISTRIBUTION.rider.android.optInUrl))
  assert.match(message, /iPhone app is not ready yet/)
  assert.match(message, /signed in to Google as ravi\.k@gmail\.com/)
  assert.match(message, /Sign in with ravi\.k@gmail\.com\.$/)
  assert.doesNotMatch(message, /browser/)
})

test('a merchant invitation points iPhones at the App Store and offers the web dashboard', () => {
  const message = inviteMessage('merchant', { firstName: null, emailAddress: 'kitchen@example.com' })
  assert.match(message, /^Welcome to Cravix Merchant\./)
  assert.ok(message.includes(APP_DISTRIBUTION.merchant.android.optInUrl))
  assert.ok(message.includes('https://apps.apple.com/in/app/id6812267417'))
  assert.doesNotMatch(message, /TestFlight/)
  assert.ok(message.includes('https://merchant.cravix.co.in'))
})

test('an invitation without an email still reads as a sentence', () => {
  const message = inviteMessage('rider', { firstName: '', emailAddress: undefined })
  assert.match(message, /Sign in with the Google account you gave us\.$/)
})

test('WhatsApp links need an Indian mobile number', () => {
  assert.equal(whatsAppInviteUrl('98765 43210', 'Hi there'), 'https://wa.me/919876543210?text=Hi%20there')
  assert.equal(whatsAppInviteUrl('+91 98765 43210', 'x'), 'https://wa.me/919876543210?text=x')
  assert.equal(whatsAppInviteUrl('12345', 'x'), null)
  assert.equal(whatsAppInviteUrl(null, 'x'), null)
})
