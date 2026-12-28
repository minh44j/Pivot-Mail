import type { CSSProperties } from 'react'
import { BrandLogo } from '../components/BrandLogo'
import { Icon } from '../components/Icon'
import { useStartShown } from '../phone/PhoneStart'
import { DeskArc } from './DeskArc'

const shapes = (n: number) => Array.from({ length: n }, (_, i) => i)

/**
 * Opening the app on a computer: the screen itself at once, with grey shapes where the mails will be, as on the phone
 * (Minhaj, 2026-12-24), not a logo and a bar. The panes have the sizes this person left them at, so nothing moves when the mail is there.
 */
export function DeskStart({ many, folders, pane, style }: { many: boolean; folders: boolean; pane: string; style: CSSProperties }) {
  useStartShown()
  return (
    <div className="app desk-start" style={style} role="status" aria-label="Loading your mail">
      <DeskArc side live />
      <aside className="rail" aria-hidden="true">
        <span className="rail-btn"><Icon name="sidebar" size={18} /></span>
        {!folders && <span className="rail-btn rail-new"><Icon name="compose" size={17} /></span>}
        <hr />
        <div className="rail-accounts">
          {shapes(many ? 5 : 1).map((n) => (
            <span key={n} className="rail-acc"><span className="ds-shape" /></span>
          ))}
        </div>
        <div className="rail-end">
          <span className="tp-icon"><Icon name="bell" size={18} /></span>
          <span className="tp-icon"><Icon name="settings" size={18} /></span>
          <span className="rail-acc"><span className="ds-shape" /></span>
        </div>
      </aside>
      <main className="workspace" data-pane={pane} data-view="list" data-folders={folders ? 'on' : 'off'} aria-hidden="true">
        <nav className="folders">
          <div className="side-head">
            <div className="side-title">
              <i className="side-logo" />
              <h1 className="logo-h1"><BrandLogo tile={false} /><i className="ds-shape ds-name" /></h1>
            </div>
            <div className="newsplit"><span className="nm-btn"><Icon name="compose" size={16} /><span>New mail</span></span></div>
          </div>
          <div className="folders-scroll">
            {shapes(11).map((n) => (
              <span key={n} className="ds-folder"><i className="ds-shape" /><i className="ds-shape" style={{ width: `${34 + ((n * 23) % 34)}%` }} /></span>
            ))}
          </div>
        </nav>
        <section className="list">
          <div className="list-top look"><span className="tb-search"><Icon name="search" size={16} /><span>Search mail, people, subjects, reference numbers</span></span></div>
          <header className="list-head"><span className="grow"><h2>{many ? 'All inboxes' : 'Inbox'}</h2></span></header>
          <div className="ds-chips">{shapes(5).map((n) => <i key={n} />)}</div>
          <div className="skel-list grow">
            {shapes(9).map((n) => (
              <div key={n} className="skel-row" style={{ ['--n' as string]: n }}>
                <span className="skel-av" />
                <span className="skel-lines">
                  <span style={{ width: `${46 + ((n * 17) % 30)}%` }} />
                  <span style={{ width: `${70 + ((n * 11) % 22)}%` }} />
                  <span style={{ width: `${55 + ((n * 23) % 35)}%` }} />
                </span>
              </div>
            ))}
          </div>
        </section>
        {pane !== 'off' && <section className="reader" />}
      </main>
    </div>
  )
}
