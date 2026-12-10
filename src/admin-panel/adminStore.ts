// Admin Panel local data store (mock backend until Supabase connects).
//
// Architecture note (Supabase-ready mapping):
//   AppDraft      -> public.applications (+ 0002 columns: price, accent_color,
//                    status, platforms, features; + versions/release notes)
//   screenshots   -> public.app_screenshots (storage_path; local dataURLs
//                    become Storage uploads at connect time)
//   downloads     -> public.app_versions + public.app_files rows
//   SiteSettings  -> public.site_settings (accent_color, homepage_app_count,
//                    login_enabled; site_name/tagline/footer_text exist)
//   Users (mock)  -> public.profiles + Supabase Auth (real list at connect)
//
// Persistence: localStorage key below. The public site reads these values
// ONLY in local mode (Supabase unconfigured). Once env vars point at a real
// Supabase project, data.ts ignores this store and reads the database.

import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../shared/supabaseClient';
import { APPS, type CatalogApp } from '../shared/catalog';
import {
  FAQ_GROUPS,
  NEWS,
  TUTORIALS,
  type FaqItem,
  type NewsPost,
  type Tutorial,
} from '../shared/content';

export const ADMIN_STORAGE_KEY = 'artplugin-admin-v2';

export type PublishState = 'published' | 'draft' | 'hidden';

export interface AppDownload {
  id: string;
  platform: string; // windows | macos | linux | web | other
  arch: string;
  fileName: string;
  sizeMb: number | null;
  sizeBytes: number | null;
  checksum: string | null; // real SHA-256 of a locally picked file
  source: 'local-file' | 'external-url' | 'storage';
  externalUrl: string | null;
  storagePath: string | null;
}

export interface AppDraft {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  accent: string; // hex color
  price: number | null; // display-only
  status: 'Early alpha' | 'In development';
  platforms: string[];
  webBuild: boolean;
  features: string[];
  glyph: string;
  publishState: PublishState;
  isFeatured: boolean;
  sortOrder: number;
  version: string;
  releaseNotes: string;
  iconDataUrl: string | null;
  iconPath: string | null; // Supabase Storage path when loaded from DB
  screenshots: string[]; // dataURLs locally; signed URLs when loaded from DB
  screenshotPaths: string[]; // parallel Storage paths (Supabase mode)
  downloads: AppDownload[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  status: 'active' | 'disabled';
  createdAt: string;
  // Analytics fields (migration 0005; null until applied / first activity)
  lastActiveAt?: string | null;
  countryCode?: string | null;
  countryName?: string | null;
  region?: string | null;
  forcePasswordChange?: boolean;
}

export interface AdminState {
  version: 1;
  apps: Record<string, AppDraft>;
  homepageCount: number;
  brandAccent: string;
  siteName: string;
  tagline: string;
  footerText: string;
  supportEmail: string;
  loginEnabled: boolean;
  tutorials: Tutorial[];
  news: NewsPost[];
  faq: { topic: string; items: FaqItem[] }[];
  users: AdminUser[]; // mock until Supabase Auth connects
  activity: { at: string; text: string }[];
}

const uid = () =>
  Math.random().toString(36).slice(2, 9) + Date.now().toString(36);

function seedApps(): Record<string, AppDraft> {
  const out: Record<string, AppDraft> = {};
  APPS.forEach((a: CatalogApp, i: number) => {
    out[a.slug] = {
      slug: a.slug,
      name: a.name,
      category: a.category,
      tagline: a.tagline,
      description: a.description,
      accent: a.accent,
      price: a.price ?? null,
      status: a.status,
      platforms: [...a.platforms],
      webBuild: a.webBuild,
      features: [...a.features],
      glyph: a.glyph,
      publishState: 'published',
      // All featured + count 17 = public site unchanged until admin edits.
      isFeatured: true,
      sortOrder: (i + 1) * 10,
      version: '',
      releaseNotes: '',
      iconDataUrl: null,
      iconPath: null,
      screenshots: [],
      screenshotPaths: [],
      downloads: [],
    };
  });
  return out;
}

export function seedState(): AdminState {
  return {
    version: 1,
    apps: seedApps(),
    homepageCount: 17,
    brandAccent: '#2D81FF',
    siteName: 'ArtPlugin',
    tagline: 'Create Beyond Limits.',
    footerText: 'Create Beyond Limits.',
    supportEmail: '',
    loginEnabled: false,
    tutorials: structuredClone(TUTORIALS),
    news: structuredClone(NEWS),
    faq: structuredClone(FAQ_GROUPS),
    users: [
      { id: 'u-admin', name: 'Site Admin', email: 'admin@artplugin.example', role: 'admin', status: 'active', createdAt: '2026-11-01' },
      { id: 'u-1', name: 'Asha Verma', email: 'asha@example.com', role: 'user', status: 'active', createdAt: '2026-11-14' },
      { id: 'u-2', name: 'Rohan Mehta', email: 'rohan@example.com', role: 'user', status: 'active', createdAt: '2026-11-28' },
      { id: 'u-3', name: 'Emily Carter', email: 'emily@example.com', role: 'user', status: 'disabled', createdAt: '2026-12-02' },
    ],
    activity: [{ at: new Date().toISOString(), text: isSupabaseConfigured ? 'Connecting to Supabase database…' : 'Local admin workspace initialized (mock data).' }],
  };
}

export function loadAdminState(): AdminState | null {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminState;
    if (parsed.version !== 1 || !parsed.apps) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAdminState(state: AdminState) {
  try {
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full/unavailable — state stays in memory for this session */
  }
}

export function logActivity(state: AdminState, text: string): AdminState {
  return {
    ...state,
    activity: [{ at: new Date().toISOString(), text }, ...state.activity].slice(0, 30),
  };
}

/** React hook: in-memory state seeded once, persisted on every change.
 *  In Supabase mode the database is the source of truth instead:
 *  initial state is an empty shell and AdminPage loads rows from the DB;
 *  localStorage persistence is disabled entirely. */
export function useAdminState() {
  const [state, setState] = useState<AdminState>(() =>
    isSupabaseConfigured ? seedState() : (loadAdminState() ?? seedState()),
  );

  useEffect(() => {
    if (!isSupabaseConfigured) saveAdminState(state);
  }, [state]);

  const update = useCallback((fn: (s: AdminState) => AdminState) => {
    setState((prev) => fn(prev));
  }, []);

  const resetAll = useCallback(() => {
    setState(seedState());
  }, []);

  return { state, setState, update, resetAll };
}

// ---------- Local-mode readers used by the public site (data.ts / pages) ----------

/** Effective catalog in local mode: admin drafts mapped to CatalogApp. */
export function getLocalCatalog(): CatalogApp[] | null {
  const s = loadAdminState();
  if (!s) return null;
  return Object.values(s.apps)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((a) => a.publishState === 'published')
    .map((a) => ({
      slug: a.slug,
      name: a.name,
      prefix: a.name.replace(/Plugin$/, '') || a.name,
      category: a.category,
      tagline: a.tagline,
      description: a.description,
      features: a.features,
      accent: a.accent,
      glyph: a.glyph,
      status: a.status,
      platforms: a.platforms,
      webBuild: a.webBuild,
      price: a.price,
      isFeatured: a.isFeatured,
      iconStyle: `linear-gradient(140deg, ${a.accent}, ${a.accent}99)`,
    }));
}

export function getLocalSettings(): { accentColor: string | null; homepageCount: number } | null {
  const s = loadAdminState();
  if (!s) return null;
  return { accentColor: s.brandAccent || null, homepageCount: s.homepageCount };
}

export function getLocalContent(): {
  tutorials: Tutorial[];
  news: NewsPost[];
  faq: { topic: string; items: FaqItem[] }[];
  supportEmail: string;
} | null {
  const s = loadAdminState();
  if (!s) return null;
  return { tutorials: s.tutorials, news: s.news, faq: s.faq, supportEmail: s.supportEmail };
}

export { uid };
