import { useState } from 'react'
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react'

import { APP_DISTRIBUTION, inviteMessage, whatsAppInviteUrl, type PartnerApp } from '../../lib/appDistribution'

type Props = {
  app: PartnerApp
  firstName: string | null | undefined
  emailAddress: string | null | undefined
  mobileNo: string | null | undefined
}

/**
 * Getting a new rider or kitchen member into the app. The partner apps are on closed
 * testing, so the admin has to put the person's Google email on the tester list before the
 * download link will work for them; this panel walks through that and the invitation.
 */
export default function AppAccessPanel({ app, firstName, emailAddress, mobileNo }: Props) {
  const dist = APP_DISTRIBUTION[app]
  const message = inviteMessage(app, { firstName, emailAddress })
  const whatsApp = whatsAppInviteUrl(mobileNo, message)
  const [copied, setCopied] = useState<string | null>(null)

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000)
    } catch {
      window.prompt('Copy this:', text)
    }
  }

  const copyButton = (key: string, text: string, label: string) => (
    <button className="ghost-button" type="button" onClick={() => void copy(key, text)}>
      {copied === key ? <Check size={15} /> : <Copy size={15} />} {copied === key ? 'Copied' : label}
    </button>
  )

  return (
    <section className="panel app-access-panel">
      <p className="section-kicker">App access</p>
      <h3>Get them into {dist.appName}</h3>
      <ol className="app-access-steps">
        <li>
          <strong>Add {emailAddress || 'their Google email'} to {dist.android.testerList}.</strong>{' '}
          Android only: the download page stays closed to any Google account that is not on this list.{' '}
          <a href={dist.android.testerListUrl} target="_blank" rel="noreferrer">
            Open the tester list <ExternalLink size={13} />
          </a>
        </li>
        <li>
          <strong>Send them the invitation.</strong> It has the Android link ({dist.android.optInUrl})
          {dist.iphone ? ` and the iPhone link (${dist.iphone.via})` : ''}
          {dist.webUrl ? ', plus the web dashboard' : ''}.
          {dist.iphone ? null : ' There is no iPhone link yet, so an iPhone user has to wait for it.'}
        </li>
      </ol>
      <div className="app-access-actions">
        {whatsApp ? (
          <a className="primary-button" href={whatsApp} target="_blank" rel="noreferrer">
            <MessageCircle size={15} /> Send on WhatsApp
          </a>
        ) : null}
        {copyButton('message', message, 'Copy invitation')}
        {copyButton('android', dist.android.optInUrl, 'Copy Android link')}
        {dist.iphone ? copyButton('iphone', dist.iphone.url, 'Copy iPhone link') : null}
      </div>
      <details className="app-access-preview">
        <summary>Preview the invitation</summary>
        <pre>{message}</pre>
      </details>
    </section>
  )
}
