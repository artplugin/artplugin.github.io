import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { TUTORIALS, type Tutorial } from '../shared/content';
import { getLocalContent } from '../admin-panel/adminStore';
import { getTutorialsDb } from '../shared/data';
import { isSupabaseConfigured } from '../shared/supabaseClient';
import { usePageTitle } from '../shared/ui';

export default function TutorialsPage() {
  usePageTitle('Tutorials');
  const [dbList, setDbList] = useState<Tutorial[] | null>(null);
  useEffect(() => {
    if (isSupabaseConfigured) void getTutorialsDb().then(setDbList);
  }, []);
  const tutorials = isSupabaseConfigured
    ? (dbList ?? [])
    : (getLocalContent()?.tutorials ?? TUTORIALS);
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / Tutorials</span>
        <h1 className="h-display">Learn the craft.</h1>
        <p className="lede">
          Short, practical lessons that respect your time — ten minutes each,
          written for every ArtPlugin app.
        </p>
      </div>
      {isSupabaseConfigured && tutorials.length === 0 && (
        <div className="wrap">
          <div className="empty-panel">
            <strong>No tutorials published yet.</strong>
            Lessons appear here once they are added in the Admin Panel.
          </div>
        </div>
      )}
      <div className="cards-3">
        {tutorials.map((t) => (
          <div key={t.slug} className="info-card">
            <span className="meta-line">
              {t.level} · {t.minutes} min read
            </span>
            <h3>{t.title}</h3>
            <p>{t.summary}</p>
            <Link to={`/tutorials/${t.slug}`} className="card-link">
              Read tutorial →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TutorialDetailPage() {
  const { slug = '' } = useParams();
  const [dbList, setDbList] = useState<Tutorial[] | null>(null);
  useEffect(() => {
    if (isSupabaseConfigured) void getTutorialsDb().then(setDbList);
  }, []);
  const t = (isSupabaseConfigured ? (dbList ?? []) : (getLocalContent()?.tutorials ?? TUTORIALS)).find((x) => x.slug === slug);
  usePageTitle(t ? t.title : 'Tutorial');
  if (!t) {
    return (
      <div className="page">
        <Link to="/tutorials" className="back-link">← All tutorials</Link>
        <div className="wrap">
          <div className="empty-panel">
            <strong>Tutorial not found</strong>
            This lesson does not exist yet. Browse the available tutorials
            instead.
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <Link to="/tutorials" className="back-link">← All tutorials</Link>
      <div className="content-head" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <span className="meta-line">
          {t.level} · {t.minutes} min read
        </span>
        <h1 className="h-display" style={{ fontSize: 'clamp(1.7rem,4vw,2.6rem)' }}>
          {t.title}
        </h1>
      </div>
      <article className="article">
        {t.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </article>
    </div>
  );
}
