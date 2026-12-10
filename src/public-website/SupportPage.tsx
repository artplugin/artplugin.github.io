import { Link } from 'react-router-dom';
import { getLocalContent } from '../admin-panel/adminStore';
import { usePageTitle } from '../shared/ui';

export default function SupportPage() {
  usePageTitle('Support');
  const supportEmail = getLocalContent()?.supportEmail ?? '';
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / Support</span>
        <h1 className="h-display">Get help.</h1>
        <p className="lede">
          Find answers, learn the apps, or reach the team directly. We would
          rather you solve it in two minutes than wait two days.
        </p>
      </div>

      <div className="cards-3">
        <div className="info-card">
          <span className="meta-line">Fastest</span>
          <h3>Browse the FAQ</h3>
          <p>
            Downloads, file ownership, AI automation and pricing — the
            questions everyone asks, answered plainly.
          </p>
          <Link to="/faq" className="card-link">Open FAQ →</Link>
        </div>
        <div className="info-card">
          <span className="meta-line">Learn</span>
          <h3>Tutorials</h3>
          <p>
            Short, practical walkthroughs for the apps — from your first
            layers to your first generated app.
          </p>
          <Link to="/tutorials" className="card-link">Read tutorials →</Link>
        </div>
        <div className="info-card">
          <span className="meta-line">Direct</span>
          <h3>Talk to a human</h3>
          <p>
            Support mail is being set up with the first public builds. Until
            it opens, the FAQ and tutorials cover the common ground.
          </p>
          {supportEmail ? (
            <a className="card-link" href={`mailto:${supportEmail}`}>
              Email {supportEmail} →
            </a>
          ) : (
            <span className="card-link" aria-disabled="true" style={{ color: 'var(--faint)' }}>
              Support inbox — opening soon
            </span>
          )}
        </div>
      </div>

      <div className="wrap">
        <div className="empty-panel">
          <strong>Before you write in</strong>
          Check the app page for its current status and downloads — most
          “not working” reports during early builds are simply “not published
          yet”, which the page now says out loud.
        </div>
      </div>
    </div>
  );
}
