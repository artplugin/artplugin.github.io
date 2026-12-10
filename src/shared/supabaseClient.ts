import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Single Supabase client for the whole frontend.
// Config comes ONLY from Vite env vars (see .env.example):
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
// The anon key is safe for browsers because Row Level Security does the
// protecting. The service-role key must NEVER appear in frontend code.

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null;

/** Short-lived signed URL for a private-storage object (never public URLs). */
export async function signedUrl(
  bucket: string,
  path: string | null | undefined,
  expiresIn = 3600,
): Promise<string | null> {
  if (!supabase || !path) return null;
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error || !data) return null;
  return data.signedUrl;
}
