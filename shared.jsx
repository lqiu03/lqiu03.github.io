// Shared content + placeholder primitives across the three variations.
// One source of truth so we can iterate copy in one place.

const PROFILE = {
  name: 'Lucas Qiu',
  nameAlt: 'Qiu Lucas',
  employer: 'TraceRoot (YC S25)',
  role: 'Researcher',
  location: 'San Francisco, CA',
  email: 'lqiu03@ucla.edu',
  blurb: [
    "I'm building self-improving agents at TraceRoot.",
    "I'm interested in mechanistic interpretability and building safe machines.",
  ],
  excited: "I'm excited about AI-native physical intelligence.",
  cta:     "Get in touch with me if you love building.",
  links: [
    { label: 'Email',    href: 'mailto:lqiu03@ucla.edu' },
    { label: 'GitHub',   href: 'https://github.com/lqiu03' },
    { label: 'LinkedIn', href: 'https://linkedin.com/in/lucas-qiu/' },
    { label: 'X',        href: 'https://x.com/lqiu03', follow: true },
  ],
};

const WRITING = [
  {
    title: 'Reverse engineering a looped transformer: Inkling 2 mini',
    date:  'Dec 2026',
    kind:  'Interpretability, Inkling 2 Mini',
    desc:  'When a transformer runs the same layers three times, how does each pass know which one it is on?',
    href:  'inkling-2-mini/',
    figure: {
      src:     'inkling-loop-coil.png',
      caption: 'Reproducing Lee et al (Goodfire) on looped-transformer information flow',
    },
  },
  {
    title: 'Geometric Representations of Death in Neural Networks',
    date:  'June 2026',
    kind:  'Interpretability, Llama-3.1-8B',
    desc:  'To a transformer, what is the internal representation of "death"? A conceptual term rather to humans.',
    href:  'https://broad-booth-831.notion.site/Geometric-Representations-of-Death-in-Neural-Networks-383a3e519d1680d3a207ebdcae0ac90b?source=copy_link',
    figure: {
      src:     'geometric-death-manifold.png',
      caption: 'Reproducing Geiger et al (Goodfire) on manifold geometry',
    },
  },
  {
    title: 'Self-Improving Agent for DMR Pipeline',
    date:  'March 2025',
    kind:  'Reinforcement Learning',
    desc:  "Inspired by Andrej Karpathy's AutoResearch.",
    href:  'https://broad-booth-831.notion.site/Self-Improving-Agent-for-DMR-Pipeline-32da3e519d168090b801fb3d16e5e78a?source=copy_link',
  },
  {
    title: 'Death Motif in Reasoning Models',
    date:  'Dec 2025',
    kind:  'Interpretability, Alignment',
    desc:  'Have you wondered how reasoning models think of "death"? Are they self-aware?',
    href:  'https://broad-booth-831.notion.site/Death-Motif-in-Reasoning-Models-2d2a3e519d1680b1bdefd77e7ce81d15?source=copy_link',
  },
];

// Real headshot, framed to fit the slot. Round prop = circle, otherwise rounded square.
function Headshot({ size = 220, round = true, label = 'headshot' }) {
  const r = round ? size/2 : 6;
  return (
    <div style={{
      width: size, height: size, borderRadius: r, overflow: 'hidden',
      background: '#e8e3d8', border: '1px solid #cfc7b6', flex: '0 0 auto',
    }}>
      <img src="headshot.jpg" alt={PROFILE.name}
           style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  );
}

// Recent orgs with a PR or issue from @lqiu03, newest first.
const OSS = [
  { org: 'traceroot-ai',    label: 'traceroot' },
  { org: 'ParadevAI',       label: 'paradev' },
  { org: 'anthropics',      label: 'anthropic' },
  { org: 'nottelabs',       label: 'notte' },
  { org: 'perplexityai',    label: 'perplexity' },
];

Object.assign(window, { PROFILE, WRITING, OSS, Headshot });
