import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../shared/supabaseClient';
import { isAnalyticsPendingError } from '../shared/analytics';
import type { AdminState } from './adminStore';

/**
 * Analytics Dashboard (migration 0005).
 *
 * Every number comes from admin_analytics_* RPCs over real
 * analytics_events rows. Nothing is hardcoded or sampled.
 *
 * Honesty rules built into this UI:
 * - If migration 0005 has not been applied yet, the RPCs do not exist;
 *   the dashboard says so plainly ("pending") and shows "—" instead of
 *   invented numbers. It never presents zeros as if they were measured
 *   when the tracking tables are simply absent.
 * - Installs: "verified" counts only server-verified installs
 *   (meta.install_verified = 'true', settable only by a trusted
 *   server-side function). Client-reported installs are shown
 *   separately and never added to the verified count.
 * - Live users = distinct authenticated users with a heartbeat event
 *   in the last 5 minutes (definition shown in the UI).
 * - Country data is approximate, country-level only (IP-based geo at
 *   session start). No IP addresses are stored in the database.
 */

type Json = Record<string, unknown>;

interface Overview extends Json {
  registered_users: number;
  live_users: number;
  dau: number;
  wau: number;
  mau: number;
  downloads_total: number;
  installs_verified: number;
  installs_reported: number;
  sessions_total: number;
  uploads_total: number;
  uploads_verified: number;
  uploads_image: number;
  uploads_video: number;
  uploads_audio: number;
  active_countries_30d: number;
}

interface TrendPoint {
  day: string;
  active_users: number;
  downloads: number;
  uploads: number;
  sessions: number;
  new_users?: number;
}

interface CountryRow {
  country_code: string;
  country_name: string | null;
  registered: number;
  active_users: number;
}

interface AppRow {
  slug: string;
  name: string;
  is_published: boolean;
  downloads: number;
  installs_verified: number;
  installs_reported: number;
  dau: number;
  mau: number;
  live_users: number;
  sessions: number;
  uploads: number;
  uploads_verified: number;
  top_countries: { country_code: string; count: number }[];
}

interface UserPreview {
  id: string;
  name: string | null;
  email: string | null;
  status: string;
  last_active_at: string | null;
  country_code: string | null;
  country_name: string | null;
  created_at: string;
}

const flagOf = (code: string): string =>
  code.length === 2
    ? String.fromCodePoint(
        ...[...code.toUpperCase()].map((c) => 127397 + (c.charCodeAt(0) - 65)),
      )
    : '🌐';

const fmtDate = (iso: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
};

const fmtAgo = (iso: string | null): string => {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
};

/** Approximate country centroids [country_code, lat, lon] for the dot map. */
const CENTROIDS: Record<string, [number, number]> = {
  US: [39, -98], CA: [57, -102], MX: [23, -102], BR: [-10, -53], AR: [-35, -65],
  CL: [-33, -71], CO: [4, -72], PE: [-9, -75], GB: [54, -3], IE: [53, -8],
  DE: [51, 10], FR: [47, 2], IT: [42, 13], ES: [40, -4], PT: [39, -8],
  NL: [52, 5], BE: [51, 4], SE: [62, 15], NO: [65, 12], DK: [56, 10],
  FI: [64, 26], PL: [52, 19], AT: [48, 14], CH: [47, 8], CZ: [50, 15],
  GR: [39, 22], TR: [39, 35], RU: [60, 90], UA: [49, 32], IL: [31, 35],
  AE: [24, 54], SA: [24, 45], QA: [25, 51], EG: [27, 30], ZA: [-29, 25],
  NG: [9, 8], KE: [1, 38], MA: [32, -6], IN: [21, 79], PK: [30, 70],
  BD: [24, 90], LK: [8, 81], SG: [1, 104], MY: [4, 102], ID: [-3, 120],
  TH: [16, 101], VN: [15, 107], PH: [13, 122], JP: [36, 138], KR: [37, 128],
  CN: [35, 105], TW: [24, 121], HK: [22, 114], AU: [-25, 134], NZ: [-42, 173],
};

function WorldDotMap({ countries }: { countries: CountryRow[] }) {
  const plotted = countries.filter((c) => CENTROIDS[c.country_code]);
  const max = Math.max(1, ...plotted.map((c) => c.active_users));
  const W = 1000;
  const H = 460;
  const xy = (lat: number, lon: number): [number, number] => [
    ((lon + 180) / 360) * W,
    ((90 - lat) / 180) * H,
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="world-map" role="img" aria-label="Approximate world map of active users by country">
      {Array.from({ length: 12 }, (_, i) => (
        <line key={`v${i}`} x1={((i + 1) * W) / 12} y1={0} x2={((i + 1) * W) / 12} y2={H} className="world-grid" />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <line key={`h${i}`} x1={0} y1={((i + 1) * H) / 6} x2={W} y2={((i + 1) * H) / 6} className="world-grid" />
      ))}
      {plotted.map((c) => {
        const [lat, lon] = CENTROIDS[c.country_code];
        const [x, y] = xy(lat, lon);
        const r = 4 + Math.sqrt(c.active_users / max) * 13;
        return (
          <g key={c.country_code}>
            <circle cx={x} cy={y} r={r} className="world-dot" />
            <title>{`${c.country_name ?? c.country_code}: ${c.active_users} active`}</title>
          </g>
        );
      })}
      {plotted.length === 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle" className="world-empty">
          No country activity recorded yet
        </text>
      )}
    </svg>
  );
}

type MetricKey = 'downloads' | 'uploads' | 'active_users' | 'sessions';

function TrendBars({
  data,
  metric,
}: {
  data: TrendPoint[];
  metric: MetricKey;
}) {
  const max = Math.max(1, ...data.map((d) => Number(d[metric] ?? 0)));
  const W = 720;
  const H = 200;
  const padB = 26;
  const barW = data.length > 0 ? W / data.length : W;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="an-chart" role="img" aria-label={`${metric} trend`}>
      <line x1={0} y1={H - padB} x2={W} y2={H - padB} className="chart-axis" />
      {data.map((d, i) => {
        const v = Number(d[metric] ?? 0);
        const h = (v / max) * (H - padB - 18);
        const x = i * barW + barW * 0.18;
        const wdt = barW * 0.64;
        const showLabel = i === 0 || i === data.length - 1 || data.length <= 14;
        return (
          <g key={d.day + i}>
            <rect x={x} y={H - padB - h} width={wdt} height={Math.max(h, v > 0 ? 2 : 0)} className="chart-bar" />
            <title>{`${d.day}: ${v}`}</title>
            {showLabel && (
              <text x={x + wdt / 2} y={H - 8} textAnchor="middle" className="chart-label">
                {d.day.slice(5)}
              </text>
            )}
          </g>
        );
      })}
      {data.length === 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle" className="chart-label">
          No data yet
        </text>
      )}
    </svg>
  );
}

export function AnalyticsDashboard({
  state,
  goto,
}: {
  state: AdminState;
  goto: (s: string) => void;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [metric, setMetric] = useState<MetricKey>('downloads');
  const [countries, setCountries] = useState<CountryRow[]>([]);
  const [rangeDays, setRangeDays] = useState(30);
  const [appsA, setAppsA] = useState<AppRow[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [appTrend, setAppTrend] = useState<TrendPoint[]>([]);
  const [usersPreview, setUsersPreview] = useState<UserPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) return;
    setLoading(true);
    setLoadError(null);
    try {
      const ov = await supabase.rpc('admin_analytics_overview');
      if (ov.error) throw ov.error;
      setOverview(ov.data as Overview);
      setPending(false);
      const [tr, co, ap, us] = await Promise.all([
        supabase.rpc('admin_analytics_trend', { p_days: 14 }),
        supabase.rpc('admin_analytics_countries', { p_days: rangeDays }),
        supabase.rpc('admin_analytics_apps'),
        supabase.rpc('admin_analytics_users', {
          p_search: '',
          p_status: '',
          p_limit: 10,
          p_offset: 0,
        }),
      ]);
      if (!tr.error) setTrend((tr.data as TrendPoint[]) ?? []);
      if (!co.error) setCountries((co.data as CountryRow[]) ?? []);
      if (!ap.error) setAppsA((ap.data as AppRow[]) ?? []);
      if (!us.error) {
        const rows = ((us.data as Json)?.rows as UserPreview[]) ?? [];
        setUsersPreview(rows);
      }
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : ((e as { message?: string })?.message ?? 'Analytics load failed.');
      if (isAnalyticsPendingError(msg)) {
        setPending(true);
        setOverview(null);
      } else {
        setLoadError(msg);
      }
    }
    setLoading(false);
  }, [rangeDays]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedSlug || !supabase) {
      setAppTrend([]);
      return;
    }
    void supabase
      .rpc('admin_analytics_app_trend', { p_slug: selectedSlug, p_days: 14 })
      .then(({ data, error }) => {
        if (!error) setAppTrend((data as TrendPoint[]) ?? []);
      });
  }, [selectedSlug]);

  const publishedFallback = useMemo(
    () =>
      Object.values(state.apps)
        .filter((a) => a.publishState === 'published')
        .map((a) => ({ slug: a.slug, name: a.name })),
    [state.apps],
  );

  const selectedApp = appsA.find((a) => a.slug === selectedSlug) ?? null;
  const dash = (v: number | undefined | null) =>
    pending || v == null ? '—' : String(v);

  if (!isSupabaseConfigured) {
    return (
      <div className="panel" style={{ marginTop: 0 }}>
        <div className="panel-head"><h3>Analytics</h3></div>
        <div className="panel-body">
          <p className="hint">
            Analytics connect to the Supabase database. In local mode there
            is no activity data to report — nothing is invented here.
          </p>
        </div>
      </div>
    );
  }

  const cards: { label: string; value: string; sub?: string }[] = [
    { label: 'Registered users', value: dash(overview?.registered_users) },
    { label: 'Live users (5-min heartbeat)', value: dash(overview?.live_users) },
    { label: 'Daily active users', value: dash(overview?.dau) },
    { label: 'Weekly active users', value: dash(overview?.wau) },
    { label: 'Monthly active users', value: dash(overview?.mau) },
    { label: 'Countries active (30d)', value: dash(overview?.active_countries_30d) },
    { label: 'Total downloads', value: dash(overview?.downloads_total) },
    {
      label: 'Verified installs',
      value: dash(overview?.installs_verified),
      sub: pending ? undefined : `${dash(overview?.installs_reported)} reported by apps (unverified)`,
    },
    { label: 'Total sessions', value: dash(overview?.sessions_total) },
    {
      label: 'Reported uploads (all media)',
      value: dash(overview?.uploads_total),
      sub: pending
        ? undefined
        : `${dash(overview?.uploads_verified)} storage-verified · ${dash(overview?.uploads_image)} images · ${dash(overview?.uploads_video)} videos · ${dash(overview?.uploads_audio)} audio`,
    },
  ];

  return (
    <div>
      <h2>Analytics Dashboard</h2>
      <p className="admin-sub">
        Real numbers from the Supabase activity ledger
        (<code>analytics_events</code>). “Live” = heartbeat in the last 5
        minutes. Installs count only when server-verified — client-reported
        installs are always shown separately, never as verified.
      </p>

      {pending && (
        <div className="empty-panel" role="status" style={{ marginTop: '1rem' }}>
          <strong>Analytics database not installed yet — migration 0005 pending</strong>
          <br />
          The tracking tables and admin RPCs do not exist in Supabase yet, so
          there is no measured activity data to show (every value below is
          “—”, not zero). To activate: run{' '}
          <code>supabase/migrations/0005_analytics_system.sql</code> in the
          Supabase SQL Editor, then refresh this page. Existing site features
          are unaffected.
        </div>
      )}
      {loadError && (
        <div className="empty-panel" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Analytics load failed:</strong> {loadError}
        </div>
      )}

      <div className="stat-grid" aria-label="Key metrics">
        {cards.map((c) => (
          <div className="stat-cell" key={c.label}>
            <div className="stat-num">{loading && !overview ? '…' : c.value}</div>
            <div className="stat-label">{c.label}</div>
            {c.sub && <div className="hint">{c.sub}</div>}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.6rem' }}>
        <button type="button" className="btn-ghost btn-small" onClick={() => void load()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh analytics'}
        </button>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Activity trend — last 14 days</h3>
          <span className="seg" role="group" aria-label="Trend metric">
            {(
              [
                ['downloads', 'Downloads'],
                ['uploads', 'Uploads'],
                ['active_users', 'Active users'],
                ['sessions', 'Sessions'],
              ] as [MetricKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={metric === key ? 'is-on' : ''}
                aria-pressed={metric === key}
                onClick={() => setMetric(key)}
              >
                {label}
              </button>
            ))}
          </span>
        </div>
        <div className="panel-body">
          {pending ? (
            <p className="hint">Trend appears after migration 0005 is applied and real activity is recorded.</p>
          ) : (
            <TrendBars data={trend} metric={metric} />
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Worldwide users</h3>
          <span className="seg" role="group" aria-label="Country range">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                className={rangeDays === d ? 'is-on' : ''}
                aria-pressed={rangeDays === d}
                onClick={() => setRangeDays(d)}
              >
                {d}d
              </button>
            ))}
          </span>
        </div>
        <div className="panel-body">
          {pending ? (
            <p className="hint">
              Country distribution appears after migration 0005 is applied.
              Country is approximate (country-level IP geo at sign-in session
              start); no precise location and no IP address is stored.
            </p>
          ) : (
            <>
              <WorldDotMap countries={countries} />
              {countries.length === 0 ? (
                <p className="hint">No country activity recorded yet. Signed-in users’ approximate countries will appear here after their first tracked session.</p>
              ) : (
                <div className="an-table-wrap">
                  <table className="an-table">
                    <thead>
                      <tr><th>Country</th><th>Registered</th><th>Active ({rangeDays}d)</th><th style={{ width: '34%' }}>Share</th></tr>
                    </thead>
                    <tbody>
                      {countries.map((c) => {
                        const maxActive = Math.max(1, ...countries.map((x) => x.active_users));
                        return (
                          <tr key={c.country_code}>
                            <td>{flagOf(c.country_code)} {c.country_name ?? c.country_code} <span className="hint">({c.country_code})</span></td>
                            <td>{c.registered}</td>
                            <td>{c.active_users}</td>
                            <td>
                              <span className="share-bar">
                                <span style={{ width: `${Math.round((c.active_users / maxActive) * 100)}%` }} />
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Application analytics</h3>
          <span className="hint">Isolated per app — no mixing between applications</span>
        </div>
        <div className="panel-body">
          {pending ? (
            <>
              <p className="hint">
                Per-application numbers appear after migration 0005. Currently
                published applications (from the catalog):
              </p>
              {publishedFallback.length === 0 && <p className="hint">No published applications yet.</p>}
              {publishedFallback.map((a) => (
                <div className="activity-row" key={a.slug}>
                  <span><strong>{a.name}</strong> <span className="hint">/{a.slug}</span></span>
                  <span className="hint">analytics —</span>
                </div>
              ))}
            </>
          ) : appsA.length === 0 ? (
            <p className="hint">No applications exist yet. Apps added in the Applications module appear here automatically with their own analytics.</p>
          ) : (
            <>
              <div className="an-table-wrap">
                <table className="an-table">
                  <thead>
                    <tr>
                      <th>Application</th><th>Downloads</th><th>Installs (verified / reported)</th>
                      <th>DAU</th><th>MAU</th><th>Live</th><th>Sessions</th><th>Uploads</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appsA.map((a) => (
                      <tr
                        key={a.slug}
                        className={selectedSlug === a.slug ? 'is-sel' : ''}
                        onClick={() => setSelectedSlug(selectedSlug === a.slug ? null : a.slug)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <strong>{a.name}</strong>{' '}
                          <span className={`state-pill ${a.is_published ? 'published' : 'draft'}`}>
                            {a.is_published ? 'published' : 'not published'}
                          </span>
                          <span className="hint" style={{ display: 'block' }}>/{a.slug}</span>
                        </td>
                        <td>{a.downloads}</td>
                        <td>{a.installs_verified} / {a.installs_reported}</td>
                        <td>{a.dau}</td>
                        <td>{a.mau}</td>
                        <td>{a.live_users}</td>
                        <td>{a.sessions}</td>
                        <td>{a.uploads_verified} / {a.uploads}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint">Click an application row for its 14-day trend. Top countries (unique active users, last 30 days):</p>
              {appsA.map((a) => (
                <div className="activity-row" key={`tc-${a.slug}`}>
                  <span>{a.name}</span>
                  <span className="hint">
                    {a.top_countries.length === 0
                      ? 'no country data yet'
                      : a.top_countries.map((t) => `${flagOf(t.country_code)} ${t.country_code} (${t.count})`).join(' · ')}
                  </span>
                </div>
              ))}
              {selectedApp && (
                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '0.9rem' }}>
                  <strong>{selectedApp.name} — last 14 days</strong>
                  <TrendBars data={appTrend} metric={metric} />
                  <p className="hint">
                    Downloads {selectedApp.downloads} · Sessions {selectedApp.sessions} · Uploads{' '}
                    {selectedApp.uploads_verified} verified / {selectedApp.uploads} reported · Verified installs {selectedApp.installs_verified} (reported{' '}
                    {selectedApp.installs_reported})
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Recently registered users</h3>
          <button type="button" className="btn-ghost btn-small" onClick={() => goto('system')}>
            Open User Management
          </button>
        </div>
        <div className="panel-body">
          {pending ? (
            <p className="hint">User activity appears after migration 0005. Account management (deactivate, password reset) remains available in Login &amp; Users.</p>
          ) : usersPreview.length === 0 ? (
            <p className="hint">No user activity recorded yet.</p>
          ) : (
            usersPreview.map((u) => (
              <div className="activity-row" key={u.id}>
                <span>
                  <strong>{u.name ?? '—'}</strong>{' '}
                  <span className="hint">{u.email ?? ''}</span>
                </span>
                <span className="hint">
                  {u.country_code ? `${flagOf(u.country_code)} ${u.country_name ?? u.country_code} · ` : ''}
                  registered {fmtDate(u.created_at)} · last active {fmtAgo(u.last_active_at)}
                </span>
                <span className={`state-pill ${u.status === 'active' ? 'published' : 'hidden'}`}>{u.status}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <p className="hint" style={{ marginTop: '1rem' }}>
        Privacy: activity events are recorded only for signed-in accounts.
        Country is approximate and country-level only; IP addresses are never
        stored. Passwords are hashed by Supabase Auth and are never visible
        to the admin panel. Full user records (including history) are
        admin-only via RLS-protected RPCs.
      </p>
    </div>
  );
}
