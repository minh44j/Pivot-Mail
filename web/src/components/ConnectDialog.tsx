import { usePhoneBack } from '../phone/back'
import { useState } from 'react'
import { COMPANIES } from '../data/companies'
import type { CompanyId } from '../data/companies'
import { connectClick, connectUrl } from '../auth'
import { BrandLogo } from './BrandLogo'
import { ConnectGuide } from './ConnectGuide'
import { Icon } from './Icon'
import { GoogleG } from './SignIn'

interface Props {
  /** Pre-select when reconnecting an existing mailbox */
  initial?: { company: CompanyId }
  onClose: () => void
}

/** Real "Add account": the person chooses the company, then Google asks for permission. */
export function ConnectDialog({ initial, onClose }: Props) {
  usePhoneBack(onClose)
  const [company, setCompany] = useState<CompanyId | null>(initial?.company ?? null)
  const co = COMPANIES.find((c) => c.id === company)

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="modal small cn-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cn-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
        }}
      >
        <div className="modal-head cn-head">
          <BrandLogo word={false} />
          <div className="grow">
            <h2 id="cn-title">Add account</h2>
            <p className="cn-sub">{co ? `A mailbox in ${co.name}` : 'Connect another mailbox to Pivot Mail'}</p>
          </div>
          <button type="button" className="icon-btn" style={{ display: 'inline-grid' }} onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body">
          {!co ? (
            <>
              <p className="cn-q">Which company is the mailbox in?</p>
              <div className="co-pick" role="group" aria-label="Company">
                {COMPANIES.map((c) => (
                  <button key={c.id} type="button" className="co-card" onClick={() => setCompany(c.id)}>
                    <span className="co-ic" data-co={c.id}>
                      <Icon name={c.id === 'tmc' ? 'plane' : 'ship'} size={20} />
                    </span>
                    <span className="grow">
                      <strong>{c.name}</strong>
                      <small>@{c.domain}</small>
                    </span>
                    <Icon name="chevron" size={14} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="muted">
                Google asks you to sign in to a <strong>@{co.domain}</strong> account. You can remove it at any time.
              </p>
              <ConnectGuide email={`you@${co.domain}`} />
              <div className="modal-actions">
                {!initial && (
                  <button type="button" className="btn" onClick={() => setCompany(null)}>
                    Back
                  </button>
                )}
                <a className="si-google" href={connectUrl(co.id)} onClick={connectClick(co.id)} autoFocus>
                  <GoogleG />
                  Continue with Google
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
