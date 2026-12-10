// Shared configuration placeholders for ArtPlugin.
//
// SETUP ONLY: these are empty placeholders, not real settings.
// - No backend or database is connected.
// - No credentials, keys, or secrets belong in this file or in the repo.
// - Leave the future-backend fields blank until a backend is explicitly
//   chosen and approved; real values should only ever live in a local,
//   git-ignored environment file that is never committed.

export const sharedConfig = {
  appName: 'ArtPlugin',
  environment: 'development',

  publicWebsite: {
    title: 'ArtPlugin',
  },

  adminPanel: {
    title: 'ArtPlugin Admin',
  },

  // Placeholder only — intentionally blank. Do not fill in real values yet.
  futureBackend: {
    url: '',
    publishableKey: '',
  },
} as const;

export type SharedConfig = typeof sharedConfig;
