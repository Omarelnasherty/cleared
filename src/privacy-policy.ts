/** One thing a reviewer looks for in your privacy policy. */
export interface PolicyCheck {
  /** Stable ID, for example `deletion`. */
  id: string;
  /** What to check, as a short sentence. */
  title: string;
  /** How to check it and what usually goes wrong. */
  detail: string;
  /** Whether `cleared doctor` checks part of it for you. */
  doctor: boolean;
}

/** Meta's pages on what a privacy policy has to cover. */
export const PRIVACY_POLICY_DOCS = [
  'https://developers.facebook.com/docs/development/terms-and-policies/privacy-policy/',
  'https://developers.facebook.com/terms/',
];

const CHECKS: readonly PolicyCheck[] = [
  {
    id: 'url',
    title: 'The policy has a public URL and it is set in the App Dashboard',
    detail:
      'Put the URL in App settings > Basic > Privacy Policy URL. It must load over HTTPS without a login, a cookie wall or a redirect to a sign-in page, from any country, and for crawlers too. A link that breaks later is also a violation, so keep it up.',
    doctor: true,
  },
  {
    id: 'own-policy',
    title: 'It is your own policy, for this app',
    detail:
      'The page is clearly titled as a privacy policy and names you or your company. A policy that names another company, or a link to a platform or hosting provider policy, is not accepted.',
    doctor: false,
  },
  {
    id: 'data',
    title: 'It says what data you collect',
    detail:
      'List the kinds of data you get, with examples: profile fields such as name and email, messages, page or account IDs, device and connection data. Include the data your app gets from Meta products through each permission you request.',
    doctor: false,
  },
  {
    id: 'processing',
    title: 'It says how you process that data',
    detail:
      'Explain what happens to the data: where you store it, how long you keep it, and who else gets it, such as hosting providers, analytics or the businesses your app works for.',
    doctor: false,
  },
  {
    id: 'purposes',
    title: 'It says why you process it',
    detail:
      'Give the purpose for each kind of data, in the same terms as your App Review submission. A reviewer compares the two, so a permission you request should match a use your policy describes.',
    doctor: false,
  },
  {
    id: 'deletion',
    title: 'It says how people can ask for their data to be deleted',
    detail:
      'Give a specific way: a setting in your app, an email address or a form, and keep it working. If you have a data deletion callback, you can add that people can also ask from their Facebook settings, under Apps and Websites. Put this in the page HTML, not only in content added by JavaScript.',
    doctor: true,
  },
  {
    id: 'matches-app',
    title: 'It matches what your app does today',
    detail:
      'Read it again whenever you request a new permission or start keeping new data, and before each submission.',
    doctor: false,
  },
];

/** The sections a reviewer looks for in a privacy policy, as a checklist. */
export function privacyPolicyChecklist(): PolicyCheck[] {
  return CHECKS.map((check) => ({ ...check }));
}

const GREEN = '43;214;123';
const AMBER = '242;169;59';

/** Formats the privacy policy checklist as plain text for the terminal. */
export function formatPrivacyPolicyChecklist(options: { color?: boolean } = {}): string {
  const paint = (rgb: string, text: string) =>
    options.color ? `\x1b[38;2;${rgb}m${text}\x1b[39m` : text;

  const lines = [
    paint(GREEN, 'Privacy policy checklist'),
    'What a reviewer looks for in your privacy policy. Check each item by hand.',
    '',
  ];
  for (const check of CHECKS) {
    lines.push(`${paint(AMBER, '!')} ${check.title}`);
    lines.push(`  ${check.detail}`);
    if (check.doctor) lines.push('  cleared doctor checks part of this.');
    lines.push('');
  }
  lines.push(paint(GREEN, 'Docs'));
  lines.push(...PRIVACY_POLICY_DOCS.map((url) => `  ${url}`), '');
  lines.push(
    'This is a checklist, not legal text. What your policy says, and whether it meets the laws that apply to you, is your responsibility.',
  );
  return `${lines.join('\n')}\n`;
}
