import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from './supabaseClient';

/**
 * Privacy-conscious activity tracking (migration 0005).
 *
 * - Only signed-in users emit activity events (record_activity requires
 *   auth.uid()). Anonymous page views are never tracked.
 * - "Live user" definition: a heartbeat event within the last 5 minutes.
 *   The client sends one heartbeat per minute while signed in.
 * - Country is approximate and country-level only, from a
 *   one-per-session lookup (ipapi.co). The IP itself is NEVER stored
 *   by ArtPlugin (no IP column exists in the database); the lookup
 *   provider sees the request IP as part of that single request.
 * - Every event carries a fresh client_event_id; the database has a
 *   unique constraint on it, so retries/duplicates count once.
 * - All calls are fire-and-forget: if migration 0005 has not been
 *   applied yet, the RPCs simply do not exist and errors are swallowed
 *   (the site works exactly as before).
 */

export interface GeoInfo {
  countryCode: string | null;
  countryName: string | null;
  region: string | null;
}

const NO_GEO: GeoInfo = { countryCode: null, countryName: null, region: null };

let geoCache: GeoInfo | null = null;
let geoPromise: Promise<GeoInfo> | null = null;

/** One geo lookup per page session, cached. Never throws. */
export function ensureGeo(): Promise<GeoInfo> {
  if (geoCache) return Promise.resolve(geoCache);
  if (!geoPromise) {
    geoPromise = (async () => {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 3000);
        const res = await fetch('https://ipapi.co/json/', { signal: ctl.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`geo http ${res.status}`);
        const j = (await res.json()) as Record<string, unknown>;
        geoCache = {
          countryCode: typeof j.country_code === 'string' ? j.country_code : null,
          countryName: typeof j.country_name === 'string' ? j.country_name : null,
          region: typeof j.region === 'string' ? j.region : null,
        };
      } catch {
        geoCache = NO_GEO;
      }
      return geoCache;
    })();
  }
  return geoPromise;
}

function newEventId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random()
      .toString(16)
      .slice(2)}`;
  }
}

function slugFromPath(pathname: string): string | null {
  const m = pathname.match(/^\/apps\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

async function emitActivity(
  kind: 'heartbeat' | 'session_start' | 'session_end' | 'app_open' | 'app_close',
  slug: string | null,
): Promise<void> {
  if (!supabase) return;
  const geo = geoCache ?? NO_GEO;
  try {
    await supabase.rpc('record_activity', {
      p_kind: kind,
      p_application_slug: slug,
      p_client_event_id: newEventId(),
      p_country_code: geo.countryCode,
      p_country_name: geo.countryName,
      p_region: geo.region,
    });
  } catch {
    /* migration pending or offline — tracking must never break the UI */
  }
}

/**
 * Mount once inside the Router. Starts heartbeat tracking when a
 * session exists, emits app_open when the user opens an app page,
 * and cleans up when the session ends.
 */
export function useActivityTracking(): void {
  const { pathname } = useLocation();
  const userIdRef = useRef<string | null>(null);
  const lastSlugRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const startFor = (uid: string) => {
      if (userIdRef.current === uid) return;
      userIdRef.current = uid;
      void ensureGeo();
      void emitActivity('session_start', slugFromPath(window.location.pathname));
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => {
        void emitActivity('heartbeat', slugFromPath(window.location.pathname));
      }, 60_000);
    };
    const stop = () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      userIdRef.current = null;
      lastSlugRef.current = null;
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) startFor(data.session.user.id);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session?.user) startFor(session.user.id);
      else stop();
    });
    const onHide = () => {
      if (userIdRef.current) void emitActivity('heartbeat', slugFromPath(window.location.pathname));
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      sub.subscription.unsubscribe();
      stop();
    };
  }, []);

  useEffect(() => {
    if (!userIdRef.current) return;
    const slug = slugFromPath(pathname);
    if (slug && slug !== lastSlugRef.current) {
      lastSlugRef.current = slug;
      void emitActivity('app_open', slug);
    }
  }, [pathname]);
}

/** Fire-and-forget download tracking (anonymous downloads allowed). */
export async function trackDownload(
  slug: string,
  platformLabel: string,
  fileName: string,
  version: string | null,
): Promise<void> {
  if (!supabase) return;
  const geo = geoCache ?? (await ensureGeo());
  try {
    await supabase.rpc('record_download', {
      p_application_slug: slug,
      p_client_event_id: newEventId(),
      p_platform: platformLabel || null,
      p_file_name: fileName || null,
      p_version: version,
      p_country_code: geo.countryCode,
      p_country_name: geo.countryName,
      p_region: geo.region,
    });
  } catch {
    /* tracking must never block a download */
  }
}

/**
 * Upload tracking for in-app uploaders (desktop/web apps call this
 * when a user uploads media inside an ArtPlugin application).
 */
export async function trackUpload(
  slug: string | null,
  kind: 'image' | 'video' | 'audio',
): Promise<void> {
  if (!supabase) return;
  const geo = geoCache ?? (await ensureGeo());
  try {
    await supabase.rpc('record_upload', {
      p_application_slug: slug,
      p_kind: kind,
      p_client_event_id: newEventId(),
      p_country_code: geo.countryCode,
      p_country_name: geo.countryName,
      p_region: geo.region,
    });
  } catch {
    /* silent */
  }
}

/** True when an RPC error means migration 0005 has not been applied. */
export function isAnalyticsPendingError(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes('schema cache') ||
    m.includes('could not find the function') ||
    m.includes('does not exist') ||
    m.includes('42883') ||
    m.includes('record_activity') ||
    m.includes('admin_analytics')
  );
}
