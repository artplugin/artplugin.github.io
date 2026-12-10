import { useState } from 'react';
import { isSupabaseConfigured } from '../shared/supabaseClient';
import { uid, type AdminState } from './adminStore';
import { saveContentDb } from './supabaseAdmin';

type UpdateFn = (fn: (s: AdminState) => AdminState) => void;

const slugify = (t: string) =>
  t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'post';

export function ContentManager({
  state,
  update,
  reloadDb,
}: {
  state: AdminState;
  update: UpdateFn;
  reloadDb?: () => Promise<void>;
}) {
  const [tab, setTab] = useState<'tutorials' | 'news' | 'faq' | 'support'>('tutorials');
  const [selS, setSelS] = useState(0);
  const [selN, setSelN] = useState(0);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const saveContent = async () => {
    setSaveMsg(null);
    if (!isSupabaseConfigured) {
      update((s) => log(s, 'Content saved (local workspace).'));
      setSaveMsg('Saved in local workspace (Supabase not connected).');
      return;
    }
    try {
      await saveContentDb(state);
      setSaveMsg('Content saved to Supabase database.');
      await reloadDb?.();
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : 'Save failed.');
    }
  };

  const log = (s: AdminState, text: string) => ({
    ...s,
    activity: [{ at: new Date().toISOString(), text }, ...s.activity].slice(0, 30),
  });

  return (
    <div>
      <h2>Content Management</h2>
      <p className="admin-sub">
        {isSupabaseConfigured
          ? 'Tutorials, News, FAQ and Support content — stored in Supabase tables. The public pages read from the same database.'
          : 'Tutorials, News, FAQ and Support content — saved locally now, stored in Supabase tables after connect. The public pages read this same local data in local mode.'}
      </p>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        <span role="status" className="hint">{saveMsg}</span>
        <button type="button" className="btn-primary btn-small" onClick={saveContent}>
          {isSupabaseConfigured ? 'Save all content to database' : 'Save content (local)'}
        </button>
      </div>

      <div className="sub-tabs" style={{ marginTop: '1.1rem' }}>
        {(['tutorials', 'news', 'faq', 'support'] as const).map((t) => (
          <button key={t} type="button" className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>
            {t === 'faq' ? 'FAQ' : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'tutorials' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Tutorials ({state.tutorials.length})</h3>
            <button
              type="button"
              className="btn-primary btn-small"
              onClick={() =>
                update((s) => {
                  const tutorials = [
                    ...s.tutorials,
                    { slug: slugify('New tutorial ' + uid()), title: 'New tutorial', level: 'Beginner', minutes: 5, summary: '', body: [''] },
                  ];
                  setSelS(tutorials.length - 1);
                  return log({ ...s, tutorials }, 'Tutorial created.');
                })
              }
            >
              Add tutorial
            </button>
          </div>
          <div className="panel-body">
            <div className="field" style={{ maxWidth: 420 }}>
              <label>Select tutorial</label>
              <select value={selS} onChange={(e) => setSelS(Number(e.target.value))}>
                {state.tutorials.map((t, i) => (
                  <option key={t.slug} value={i}>{t.title}</option>
                ))}
              </select>
            </div>
            {state.tutorials[selS] && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label>Title</label>
                    <input value={state.tutorials[selS].title} onChange={(e) => update((s) => ({ ...s, tutorials: s.tutorials.map((t, i) => i === selS ? { ...t, title: e.target.value } : t) }))} />
                  </div>
                  <div className="field">
                    <label>Level</label>
                    <select value={state.tutorials[selS].level} onChange={(e) => update((s) => ({ ...s, tutorials: s.tutorials.map((t, i) => i === selS ? { ...t, level: e.target.value } : t) }))}>
                      <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Minutes</label>
                    <input type="number" value={state.tutorials[selS].minutes} onChange={(e) => update((s) => ({ ...s, tutorials: s.tutorials.map((t, i) => i === selS ? { ...t, minutes: Number(e.target.value) || 0 } : t) }))} />
                  </div>
                  <div className="field">
                    <label>URL slug</label>
                    <input value={state.tutorials[selS].slug} disabled />
                  </div>
                </div>
                <div className="field">
                  <label>Summary</label>
                  <input value={state.tutorials[selS].summary} onChange={(e) => update((s) => ({ ...s, tutorials: s.tutorials.map((t, i) => i === selS ? { ...t, summary: e.target.value } : t) }))} />
                </div>
                <div className="field">
                  <label>Body (paragraphs separated by a blank line)</label>
                  <textarea style={{ minHeight: 180 }} value={state.tutorials[selS].body.join('\n\n')} onChange={(e) => update((s) => ({ ...s, tutorials: s.tutorials.map((t, i) => i === selS ? { ...t, body: e.target.value.split('\n\n').filter((p) => p.trim() !== '') } : t) }))} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-danger-ghost"
                    onClick={() =>
                      update((s) => {
                        const tutorials = s.tutorials.filter((_, i) => i !== selS);
                        setSelS(0);
                        return log({ ...s, tutorials }, 'Tutorial deleted.');
                      })
                    }
                  >
                    Delete tutorial
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'news' && (
        <div className="panel">
          <div className="panel-head">
            <h3>News ({state.news.length})</h3>
            <button
              type="button"
              className="btn-primary btn-small"
              onClick={() =>
                update((s) => {
                  const news = [...s.news, { slug: slugify('New post ' + uid()), title: 'New post', date: 'December 2026', summary: '', body: [''] }];
                  setSelN(news.length - 1);
                  return log({ ...s, news }, 'News post created.');
                })
              }
            >
              Add post
            </button>
          </div>
          <div className="panel-body">
            <div className="field" style={{ maxWidth: 420 }}>
              <label>Select post</label>
              <select value={selN} onChange={(e) => setSelN(Number(e.target.value))}>
                {state.news.map((n, i) => (
                  <option key={n.slug} value={i}>{n.title}</option>
                ))}
              </select>
            </div>
            {state.news[selN] && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label>Title</label>
                    <input value={state.news[selN].title} onChange={(e) => update((s) => ({ ...s, news: s.news.map((n, i) => i === selN ? { ...n, title: e.target.value } : n) }))} />
                  </div>
                  <div className="field">
                    <label>Date label</label>
                    <input value={state.news[selN].date} onChange={(e) => update((s) => ({ ...s, news: s.news.map((n, i) => i === selN ? { ...n, date: e.target.value } : n) }))} />
                  </div>
                </div>
                <div className="field">
                  <label>Summary</label>
                  <input value={state.news[selN].summary} onChange={(e) => update((s) => ({ ...s, news: s.news.map((n, i) => i === selN ? { ...n, summary: e.target.value } : n) }))} />
                </div>
                <div className="field">
                  <label>Body (paragraphs separated by a blank line)</label>
                  <textarea style={{ minHeight: 180 }} value={state.news[selN].body.join('\n\n')} onChange={(e) => update((s) => ({ ...s, news: s.news.map((n, i) => i === selN ? { ...n, body: e.target.value.split('\n\n').filter((p) => p.trim() !== '') } : n) }))} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-danger-ghost"
                    onClick={() =>
                      update((s) => {
                        const news = s.news.filter((_, i) => i !== selN);
                        setSelN(0);
                        return log({ ...s, news }, 'News post deleted.');
                      })
                    }
                  >
                    Delete post
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'faq' && (
        <div className="panel">
          <div className="panel-head">
            <h3>FAQ ({state.faq.reduce((n, g) => n + g.items.length, 0)} questions)</h3>
            <button
              type="button"
              className="btn-primary btn-small"
              onClick={() => update((s) => log({ ...s, faq: [...s.faq, { topic: 'New topic', items: [] }] }, 'FAQ group added.'))}
            >
              Add group
            </button>
          </div>
          <div className="panel-body">
            {state.faq.map((g, gi) => (
              <div key={gi} style={{ border: '1px solid var(--line)', padding: '1rem' }}>
                <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'end' }}>
                  <div className="field" style={{ flex: 1 }}>
                    <label>Group topic</label>
                    <input value={g.topic} onChange={(e) => update((s) => ({ ...s, faq: s.faq.map((x, i) => i === gi ? { ...x, topic: e.target.value } : x) }))} />
                  </div>
                  <button
                    type="button"
                    className="btn-danger-ghost"
                    onClick={() => update((s) => log({ ...s, faq: s.faq.filter((_, i) => i !== gi) }, 'FAQ group deleted.'))}
                  >
                    Delete group
                  </button>
                </div>
                {g.items.map((item, ii) => (
                  <div key={ii} style={{ marginTop: '0.8rem', display: 'grid', gap: '0.5rem' }}>
                    <div className="field">
                      <label>Question</label>
                      <input value={item.question} onChange={(e) => update((s) => ({ ...s, faq: s.faq.map((x, i) => i === gi ? { ...x, items: x.items.map((y, j) => j === ii ? { ...y, question: e.target.value } : y) } : x) }))} />
                    </div>
                    <div className="field">
                      <label>Answer</label>
                      <textarea value={item.answer} onChange={(e) => update((s) => ({ ...s, faq: s.faq.map((x, i) => i === gi ? { ...x, items: x.items.map((y, j) => j === ii ? { ...y, answer: e.target.value } : y) } : x) }))} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() => update((s) => ({ ...s, faq: s.faq.map((x, i) => i === gi ? { ...x, items: x.items.filter((_, j) => j !== ii) } : x) }))}
                      >
                        Delete question
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  style={{ marginTop: '0.8rem' }}
                  onClick={() => update((s) => ({ ...s, faq: s.faq.map((x, i) => i === gi ? { ...x, items: [...x.items, { question: '', answer: '' }] } : x) }))}
                >
                  Add question
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="panel">
          <div className="panel-head"><h3>Support settings</h3></div>
          <div className="panel-body">
            <div className="field" style={{ maxWidth: 460 }}>
              <label>Support email (shown on Support page when set)</label>
              <input
                type="email"
                placeholder="support@… (leave empty to show 'opening soon')"
                value={state.supportEmail}
                onChange={(e) => update((s) => ({ ...s, supportEmail: e.target.value }))}
              />
              <span className="hint">
                When set, the public Support page shows a working mailto link.
                When empty, it honestly says the inbox opens with first builds.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
