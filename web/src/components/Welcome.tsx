import { connectClick, connectUrl } from '../auth'
import { ConnectGuide } from './ConnectGuide'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { GoogleG } from './SignIn'

interface Props {
  /** First name, for the greeting */
  name: string
  email: string
  company: 'scl' | 'tmc'
  /** Why the last try did not work, in plain words; it stays here until the mailbox is connected */
  problem?: { text: string; boxes: boolean } | null
  onOther: () => void
}

const TRUST: { icon: IconName; text: string }[] = [
  { icon: 'lock', text: 'Private to you. Not even an administrator can open your mailbox.' },
  { icon: 'send', text: 'Everything stays in your Gmail.' },
]

/**
 * What a signed-in person sees in the main area until their first mailbox is connected.
 * It sits inside the normal app frame (top bar, folder list), so it reads as the same place,
 * not a different page. Signing in proves who they are; connecting is a separate permission
 * Google asks for: one big button, and pictures of what Google shows next.
 */
export function Welcome({ name, email, company, problem, onOther }: Props) {
  const first = name.trim().split(/\s+/)[0] || 'there'
  return (
    <section className="welcome-main" aria-labelledby="wl-title">
      <div className="wl-in">
        <h1 id="wl-title">Welcome, {first}</h1>
        <p className="wl-lead">Connect your mailbox and your mail opens here. It takes less than a minute, and only once.</p>
        {problem && (
          <p className="wl-problem" role="alert">
            <Icon name="warn" size={16} />
            {problem.text}
          </p>
        )}
        <a className="wl-go" href={connectUrl(company, 'personal')} onClick={connectClick(company, 'personal')}>
          <span className="wl-g" aria-hidden="true">
            <GoogleG />
          </span>
          <span className="wl-addr">Connect {email}</span>
        </a>
        <button type="button" className="wl-link" onClick={onOther}>
          Connect a different or shared mailbox
        </button>

        <h2>What you will see next</h2>
        <ConnectGuide email={email} name={name} inbox missed={problem?.boxes} />

        <ul className="wl-trust">
          {TRUST.map((t) => (
            <li key={t.text}>
              <Icon name={t.icon} size={16} />
              {t.text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
