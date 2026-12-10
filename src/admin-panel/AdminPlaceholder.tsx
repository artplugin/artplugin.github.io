import { sharedConfig } from '../shared/config';

/**
 * Minimal scaffold placeholder for the admin panel module.
 * Phase 1: routed at /admin with this placeholder content only —
 * no real admin pages, login, or features yet. Future admin work
 * will be built inside this folder.
 */
export function AdminPlaceholder() {
  return (
    <main>
      <h1>{sharedConfig.adminPanel.title}</h1>
      <p>Setup only — the admin panel scaffold is ready. No pages yet.</p>
    </main>
  );
}
