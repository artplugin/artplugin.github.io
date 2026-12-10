import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { NEWS, type NewsPost } from '../shared/content';
import { getLocalContent } from '../admin-panel/adminStore';
import { getNewsDb } from '../shared/data';
import { isSupabaseConfigured } from '../shared/supabaseClient';
import { usePageTitle } from '../shared/ui';

export default function NewsPage() {
  usePageTitle('News');
  const [dbList, setDbList] = useState<NewsPost[] | null>(null);
  useEffect(() => {
    if (isSupabaseConfigured) void getNewsDb().then(setDbList);
  }, []);
  const news = isSupabaseConfigured
    ? (dbList ?? [])
    : (getLocalContent()?.news ?? NEWS);
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / News</span>
        <h1 className="h-display">News &amp; updates.</h1>
        <p className="lede">
          Release notes, thinking-out-loud posts and ecosystem updates —
          published here the day they are true.
        </p>
      </div>
      {isSupabaseConfigured && news.length === 0 && (
        <div className="wrap">
          <div className="empty-panel">
            <strong>No news published yet.</strong>
            Posts appear here once they are added in the Admin Panel.
          </div>
        </div>
      )}
      <div className="cards-3">
        {news.map((n) => (
          <div key={n.slug} className="info-card">
            <span className="meta-line">{n.date}</span>
            <h3>{n.title}</h3>
            <p>{n.summary}</p>
            <Link to={`/news/${n.slug}`} className="card-link">
              Read post →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NewsDetailPage() {
  const { slug = '' } = useParams();
  const [dbList, setDbList] = useState<NewsPost[] | null>(null);
  useEffect(() => {
    if (isSupabaseConfigured) void getNewsDb().then(setDbList);
  }, []);
  const post = (isSupabaseConfigured ? (dbList ?? []) : (getLocalContent()?.news ?? NEWS)).find((x) => x.slug === slug);
  usePageTitle(post ? post.title : 'News');
  if (!post) {
    return (
      <div className="page">
        <Link to="/news" className="back-link">← All news</Link>
        <div className="wrap">
          <div className="empty-panel">
            <strong>Post not found</strong>
            This story does not exist. Browse the latest ArtPlugin news
            instead.
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <Link to="/news" className="back-link">← All news</Link>
      <div className="content-head" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <span className="meta-line">{post.date}</span>
        <h1 className="h-display" style={{ fontSize: 'clamp(1.7rem,4vw,2.6rem)' }}>
          {post.title}
        </h1>
      </div>
      <article className="article">
        {post.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </article>
    </div>
  );
}
