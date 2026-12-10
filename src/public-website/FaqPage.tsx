import { useEffect, useState } from 'react';
import { FAQ_GROUPS } from '../shared/content';
import { getLocalContent } from '../admin-panel/adminStore';
import { getFaqDb } from '../shared/data';
import { isSupabaseConfigured } from '../shared/supabaseClient';
import { usePageTitle } from '../shared/ui';

export default function FaqPage() {
  usePageTitle('FAQ');
  const [open, setOpen] = useState<string | null>(null);
  const [dbGroups, setDbGroups] = useState<Awaited<ReturnType<typeof getFaqDb>>>(null);
  useEffect(() => {
    if (isSupabaseConfigured) void getFaqDb().then(setDbGroups);
  }, []);
  const groups = isSupabaseConfigured
    ? (dbGroups ?? [])
    : (getLocalContent()?.faq ?? FAQ_GROUPS);

  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / FAQ</span>
        <h1 className="h-display">Frequently asked questions.</h1>
        <p className="lede">
          Straight answers about downloads, file ownership, AI automation and
          pricing.
        </p>
      </div>

      {isSupabaseConfigured && groups.length === 0 && (
        <div className="wrap">
          <div className="empty-panel">
            <strong>No FAQ published yet.</strong>
            Questions appear here once they are added in the Admin Panel.
          </div>
        </div>
      )}
      {groups.map((group) => (
        <div key={group.topic}>
          <h2 className="faq-group-head">{group.topic}</h2>
          {group.items.map((item) => {
            const key = group.topic + ':' + item.question;
            const isOpen = open === key;
            return (
              <div className="faq-item" key={key}>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : key)}
                >
                  <span>{item.question}</span>
                  <span className="faq-chev" aria-hidden="true">{isOpen ? '—' : '+'}</span>
                </button>
                {isOpen && <div className="faq-a">{item.answer}</div>}
              </div>
            );
          })}
        </div>
      ))}

      <div className="wrap" style={{ paddingBottom: '3rem' }}>
        <p className="suite-note">
          Still stuck? The <a href="/support">Support page</a> points you to
          the fastest next step.
        </p>
      </div>
    </div>
  );
}
