// Supporting-page content (tutorials, news, FAQ, pricing).
// Kept as data so pages stay simple and content is easy to edit.
// When Supabase is connected these can move to database tables later.

export interface Tutorial {
  slug: string;
  title: string;
  level: string;
  minutes: number;
  summary: string;
  body: string[]; // paragraphs
}

export const TUTORIALS: Tutorial[] = [
  {
    slug: 'first-vector-shape',
    title: 'Your First Vector Shape, Done Properly',
    level: 'Beginner',
    minutes: 10,
    summary:
      'The pen tool, anchor points and handles — the three ideas behind every quality vector drawing.',
    body: [
      'A vector shape is a path made of anchor points joined by segments. Click to place straight anchors; click and drag to place curved anchors with handles. The handles decide how the curve bends between points.',
      'Keep anchor counts low. A smooth S-curve needs two well-placed anchors, not twenty. Zoom in, look for bumps you did not intend, and delete the extra points — cleaner paths scale, print and animate better.',
      'Finish by stroking the path with a variable-width stroke, then export SVG for the web or PDF for print. Because vectors store math instead of pixels, your drawing stays sharp at billboard size.',
    ],
  },
];

export interface NewsPost {
  slug: string;
  title: string;
  date: string;
  summary: string;
  body: string[];
}

export const NEWS: NewsPost[] = [
  {
    slug: 'welcome-to-artplugin',
    title: 'Welcome to ArtPlugin',
    date: 'December 2026',
    summary:
      'Creative tools, one calm ecosystem — and a website that grows with every app added.',
    body: [
      'ArtPlugin is a family of creative applications built for people — and for the AI agents increasingly working alongside them. Photo, video, audio, vector, layout, CAD and more, all speaking the same file language and sharing the same calm design system.',
      'This website is the front door. Every app gets its own page with highlights, downloads and release notes as builds land. Nothing here rents you your own work back: your files stay yours, on your machine.',
      'The first public builds are rolling out app by app. Follow the News page — when an installer is published, it appears on that app’s page the same day.',
    ],
  },
  {
    slug: 'why-local-first',
    title: 'Why ArtPlugin Is Local-First',
    date: 'December 2026',
    summary:
      'Your projects are not content. They are your work — so they live on your disk, not in our cloud.',
    body: [
      'Cloud tools are convenient until they are not: connections drop, prices change, files become hostages. ArtPlugin takes the other road. Applications run on your machine, open your files offline, and keep working when the network does not.',
      'Local-first also means fast. No upload queues before you can edit, no spinner between you and your timeline. Modern laptops are powerful; your tools should feel like it.',
      'Where an account fits at all — syncing settings, comments, team libraries — it is a convenience layered on top of files you own, never a gate in front of them.',
    ],
  },
  {
    slug: 'ai-plugins-ecosystem',
    title: 'Built for Humans, Ready for Agents',
    date: 'December 2026',
    summary:
      'Every ArtPlugin app exposes the same plugin and API surface — so people and AI agents can drive the same tools.',
    body: [
      'AI models are becoming collaborators in creative work: drafting, retrieving, arranging, rendering. They do their best work when tools expose clean, discoverable interfaces instead of bespoke hacks.',
      'ArtPlugin applications therefore ship with plugin APIs and automation endpoints from day one. An agent can open a project, apply a grade, export a version and report back — through the same machinery a person uses.',
      'The website you are reading, the apps below and the automation layer behind them are one ecosystem. Explore the apps, and watch this space as builds arrive.',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_GROUPS: { topic: string; items: FaqItem[] }[] = [
  {
    topic: 'Getting started',
    items: [
      {
        question: 'How do I download an ArtPlugin app?',
        answer:
          'Each app page has a Downloads section. When an installer is published it appears there for Windows, macOS and Linux, with checksums you can verify. Until a build is published, the page shows its status honestly instead of a dead button.',
      },
      {
        question: 'Do I need an account to use the apps?',
        answer:
          'No. The desktop applications work fully offline with no account. An account is only needed for optional services such as the web studio and syncing settings between machines.',
      },
      {
        question: 'Which platforms are supported?',
        answer:
          'ArtPlugin apps target Windows, macOS and Linux. Selected apps also ship a web build you can run in a browser or host yourself.',
      },
    ],
  },
  {
    topic: 'Files and ownership',
    items: [
      {
        question: 'Who owns my files?',
        answer:
          'You do — completely. Projects live on your disk in open or well-documented formats. ArtPlugin never uploads your work unless you explicitly ask it to, and exports are yours to use anywhere.',
      },
      {
        question: 'Can I open my ArtPlugin files in other software?',
        answer:
          'Yes. Apps import and export standard formats (PSD-style layered images where applicable, SVG, PDF, WAV, STEP and more) so your work is never trapped.',
      },
      {
        question: 'What happens if ArtPlugin disappears?',
        answer:
          'Your installed apps keep working offline, and your files remain readable. That is the point of local-first: no server switch can take your tools away.',
      },
    ],
  },
  {
    topic: 'AI and automation',
    items: [
      {
        question: 'Can AI agents use ArtPlugin apps?',
        answer:
          'Yes — that is a design goal. Each app exposes plugin and automation interfaces so AI assistants can perform tasks (open, edit, render, export) through the same pathways people use.',
      },
      {
        question: 'Does my work get sent to AI models?',
        answer:
          'Only when you invoke a feature that needs it, and only the content that feature requires. Core editing is on-device; on-device selection and processing mean most work never leaves your machine.',
      },
    ],
  },
  {
    topic: 'Pricing and licensing',
    items: [
      {
        question: 'What does ArtPlugin cost?',
        answer:
          'See the Pricing page for current plans. Core viewing and file access will always be free; paid plans fund development and the optional cloud services.',
      },
      {
        question: 'Can I use ArtPlugin at work or school?',
        answer:
          'Yes. Plans cover personal and commercial use. Team plans add shared libraries and managed seats — details are on the Pricing page.',
      },
    ],
  },
];

export interface PricePlan {
  name: string;
  monthly: number | null; // null = free
  blurb: string;
  features: string[];
  cta: string;
  featured?: boolean;
}

export const PLANS: PricePlan[] = [
  {
    name: 'Starter',
    monthly: null,
    blurb: 'Everything you need to begin your craft.',
    features: [
      'All 17 apps, core editing features',
      'Your files stay local, always',
      'Community support',
      'Update notifications',
    ],
    cta: 'Get started',
  },
  {
    name: 'Creator',
    monthly: 12,
    blurb: 'For professionals who create every day.',
    features: [
      'Everything in Starter',
      'Advanced color, audio and export tooling',
      'Priority updates and early builds',
      'Plugin and automation APIs',
      'Email support',
    ],
    cta: 'Upgrade to Creator',
    featured: true,
  },
  {
    name: 'Studio',
    monthly: 29,
    blurb: 'For teams shipping together.',
    features: [
      'Everything in Creator',
      'Shared libraries and brand kits',
      'Managed seats and roles',
      'AI agent automation at scale',
      'Priority support',
    ],
    cta: 'Upgrade to Studio',
  },
];
