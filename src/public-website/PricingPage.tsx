import { PLANS } from '../shared/content';
import { usePageTitle } from '../shared/ui';

export default function PricingPage() {
  usePageTitle('Pricing');
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / Pricing</span>
        <h1 className="h-display">Simple, honest pricing.</h1>
        <p className="lede">
          The apps are free to start and your files are always yours. Paid
          plans fund development and the optional cloud services — cancel
          anytime, keep your work forever.
        </p>
      </div>

      <div className="plan-grid">
        {PLANS.map((plan) => (
          <div key={plan.name} className={'plan-card' + (plan.featured ? ' featured' : '')}>
            <span className="plan-name">{plan.name}</span>
            <div className="plan-price">
              {plan.monthly === null ? (
                <>
                  Free <small>forever</small>
                </>
              ) : (
                <>
                  ${plan.monthly} <small>/ month</small>
                </>
              )}
            </div>
            <p className="plan-blurb">{plan.blurb}</p>
            <ul className="plan-features">
              {plan.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <span className="plan-note" aria-hidden="true">
              {plan.monthly === null ? 'Free for everyone' : 'Public builds coming soon'}
            </span>
          </div>
        ))}
      </div>

      <div className="wrap">
        <div className="empty-panel">
          <strong>Pricing is display-only right now</strong>
          There is no checkout, subscription or paid access yet — plan prices
          are simply information, editable anytime. When paid features arrive
          later, they will be added properly; until then, everything on this
          site is free to explore and use.
        </div>
      </div>
    </div>
  );
}
