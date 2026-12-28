import { Icon } from './Icon'
import { GoogleG } from './SignIn'

/**
 * What Google shows after "Connect", drawn with the person's own address: choose the account, tick every box, and the mail opens.
 * The second picture matters most: Google lets people leave boxes empty, and then there is no mail to show.
 */
export function ConnectGuide({ email, name, inbox = false, missed = false }: { email: string; name?: string; inbox?: boolean; missed?: boolean }) {
  const letter = (name || email).trim().charAt(0).toUpperCase() || 'P'
  return (
    <ol className="cg">
      <li>
        <div className="cg-pic" aria-hidden="true">
          <div className="cg-win">
            <p className="cg-head">
              <GoogleG size={12} />
              Choose an account
            </p>
            <div className="cg-acc">
              <span className="cg-face">{letter}</span>
              <span>
                {name && <b>{name}</b>}
                <small>{email}</small>
              </span>
              <i className="cg-tap" />
            </div>
            <div className="cg-acc quiet">
              <span className="cg-face" />
              <span className="cg-bar" />
            </div>
          </div>
        </div>
        <strong>Choose your account</strong>
        <p>Press your work address in the list.</p>
      </li>
      <li className={missed ? 'missed' : undefined}>
        <div className="cg-pic" aria-hidden="true">
          <div className="cg-win">
            <p className="cg-head">
              <GoogleG size={12} />
              Allow Pivot Mail
            </p>
            <div className="cg-tick all">
              Select all
              <span className="cg-box">
                <Icon name="check" size={10} />
              </span>
            </div>
            {[72, 58].map((w) => (
              <div key={w} className="cg-tick">
                <span className="cg-bar" style={{ width: `${w}%` }} />
                <span className="cg-box">
                  <Icon name="check" size={10} />
                </span>
              </div>
            ))}
            <span className="cg-next">Continue</span>
          </div>
        </div>
        <strong>Tick every box</strong>
        <p>Then press Continue. If a box stays empty, your mail cannot open.</p>
      </li>
      {inbox && (
        <li>
          <div className="cg-pic" aria-hidden="true">
            <div className="cg-win cg-inbox">
              <p className="cg-head">Inbox</p>
              {[64, 48, 56].map((w, i) => (
                <div key={w} className="cg-mail">
                  <span className="cg-face" data-n={i} />
                  <span>
                    <span className="cg-bar strong" style={{ width: `${w}%` }} />
                    <span className="cg-bar" />
                  </span>
                </div>
              ))}
            </div>
          </div>
          <strong>Your mail opens</strong>
          <p>You come back here by yourself. The newest mail is first.</p>
        </li>
      )}
    </ol>
  )
}
