// Where riders and kitchens get the Cravix partner apps.
//
// Neither partner app is on public Google Play: they ship on closed testing tracks, so a
// person can only install one after their Google email is on the track's tester list and
// they have opted in. On iPhone the merchant app is on the App Store; the rider app goes on
// TestFlight, and its public link exists only once Apple's beta review passes. Onboarding is
// not finished until the person has the app, so the admin panel shows these steps next to
// every new rider and kitchen.

export type PartnerApp = 'rider' | 'merchant'

export type AppDistribution = {
  appName: string
  android: {
    /** The opt-in page. It only works for a Google account on the tester list. */
    optInUrl: string
    /** Where an admin adds the person's Google email so the opt-in page lets them in. */
    testerList: string
    testerListUrl: string
  }
  /** Null while there is no iPhone link to hand out yet. */
  iphone: {
    url: string
    via: 'App Store' | 'TestFlight'
  } | null
  /** A browser alternative, when the partner has one. */
  webUrl: string | null
}

export const APP_DISTRIBUTION: Record<PartnerApp, AppDistribution> = {
  rider: {
    appName: 'Cravix Rider',
    android: {
      optInUrl: 'https://play.google.com/apps/testing/com.dipakgpatil.easycommerce.rider',
      testerList: 'the Google Group cravix-rider@googlegroups.com',
      testerListUrl: 'https://groups.google.com/g/cravix-rider/members',
    },
    iphone: null,
    webUrl: null,
  },
  merchant: {
    appName: 'Cravix Merchant',
    android: {
      optInUrl: 'https://play.google.com/apps/testing/com.dipakgpatil.easycommerce.merchant',
      testerList: 'the "Internal-testing-group" email list in Play Console',
      testerListUrl:
        'https://play.google.com/console/u/0/developers/6068931531944753821/app/4975506913020537470/tracks/4699060272170494252?tab=testers',
    },
    iphone: {
      url: 'https://apps.apple.com/in/app/id6812267417',
      via: 'App Store',
    },
    webUrl: 'https://merchant.cravix.co.in',
  },
}

export type InviteTarget = {
  firstName: string | null | undefined
  emailAddress: string | null | undefined
}

/** A ready-to-send invitation, written for WhatsApp or SMS: plain text, short lines, no markup. */
export function inviteMessage(app: PartnerApp, target: InviteTarget): string {
  const dist = APP_DISTRIBUTION[app]
  const name = target.firstName?.trim()
  const email = target.emailAddress?.trim().toLowerCase() || 'the Google account you gave us'
  const iphoneStep = !dist.iphone
    ? "The iPhone app is not ready yet. We'll send you the link when it is."
    : dist.iphone.via === 'TestFlight'
      ? `Install Apple's TestFlight app, then open ${dist.iphone.url} and tap Install.`
      : `Install ${dist.appName} from ${dist.iphone.url}`
  const lines = [
    `${name ? `Hi ${name}, w` : 'W'}elcome to ${dist.appName}.`,
    '',
    'Android:',
    `1. On your phone, open ${dist.android.optInUrl} while signed in to Google as ${email}.`,
    '2. Tap "Become a tester", then install the app from the Play Store link on that page.',
    '',
    'iPhone:',
    iphoneStep,
  ]
  if (dist.webUrl) {
    lines.push('', `Or use it in a browser: ${dist.webUrl}`)
  }
  lines.push('', `Sign in with ${email}.`)
  return lines.join('\n')
}

/** A wa.me link that opens WhatsApp with the invitation typed out, for Indian mobile numbers. */
export function whatsAppInviteUrl(mobileNo: string | null | undefined, message: string): string | null {
  const digits = (mobileNo ?? '').replace(/\D/g, '')
  const number = digits.length === 10 ? `91${digits}` : digits.length === 12 && digits.startsWith('91') ? digits : null
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null
}
