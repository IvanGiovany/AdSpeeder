import type { HealthIssue, TabStatus } from './messaging';

/** Where "Report a problem" files issues. */
export const ISSUES_URL = 'https://github.com/IvanGiovany/AdSpeeder/issues/new';

export interface ReportContext {
  version: string;
  /** e.g. "Chrome 143" or "Firefox 146"; never the full user agent string. */
  browser: string;
  status: TabStatus | null;
}

const HEALTH_TEXT: Record<HealthIssue, string> = {
  'selector-drift': 'Ad detection may be out of date on this site.',
  'detection-lost': 'An ad ran longer than expected, so AdSpeeder stepped back.',
};

/** The popup warning line for a health problem. */
export function healthMessage(issue: HealthIssue): string {
  return `${HEALTH_TEXT[issue]} Please report a problem so it can be fixed.`;
}

/** Browser name and major version from a user agent, without the rest of the string. */
export function browserLabel(userAgent: string): string {
  const patterns: [string, RegExp][] = [
    ['Edge', /Edg\/(\d+)/],
    ['Firefox', /Firefox\/(\d+)/],
    ['Chrome', /Chrome\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ];
  for (const [name, re] of patterns) {
    const match = re.exec(userAgent);
    if (match?.[1]) return `${name} ${match[1]}`;
  }
  return 'Unknown browser';
}

/**
 * A prefilled GitHub issue link. It carries only the extension version, browser name and
 * major version, the platform and the detection state: no page URL, video id or settings.
 * Nothing is sent until the user reviews the issue on GitHub and submits it.
 */
export function buildReportUrl(ctx: ReportContext): string {
  const s = ctx.status;
  const lines = [
    '**What happened?**',
    '',
    '<!-- e.g. the ad was not sped up, the video stayed fast or muted after the ad -->',
    '',
    '**Details (filled in by AdSpeeder)**',
    '',
    `- AdSpeeder: ${ctx.version}`,
    `- Browser: ${ctx.browser}`,
    `- Site: ${s?.platform ?? 'not a supported page'}`,
    `- State: ${s?.phase ?? 'unknown'}`,
  ];
  if (s?.health) lines.push(`- Health: ${s.health}`);
  if (s?.diagnostics) {
    lines.push(`- Selectors: ${s.diagnostics.selectorsVersion}`);
    const chains = Object.entries(s.diagnostics.chainIndices)
      .map(([name, index]) => `${name}=${String(index)}`)
      .join(', ');
    if (chains) lines.push(`- Chain indices: ${chains}`);
  }
  const title = s?.health
    ? `Detection problem on ${s.platform}: ${s.health}`
    : `Problem on ${s?.platform ?? 'a page'}`;
  const url = new URL(ISSUES_URL);
  url.searchParams.set('title', title);
  url.searchParams.set('body', lines.join('\n'));
  return url.toString();
}
