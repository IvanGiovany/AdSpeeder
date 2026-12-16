import { describe, expect, it } from 'vitest';
import type { TabStatus } from '../../src/shared/messaging';
import { browserLabel, buildReportUrl, healthMessage, ISSUES_URL } from '../../src/shared/report';

const status: TabStatus = {
  platform: 'youtube',
  phase: 'watching',
  rate: null,
  pod: null,
  health: 'selector-drift',
  diagnostics: {
    selectorsVersion: '2026.12.15-1',
    chainIndices: { playerRoot: 0, adBadgeText: 2 },
  },
};

describe('report a problem', () => {
  it('builds a GitHub issue link with diagnostics and nothing personal', () => {
    const url = new URL(buildReportUrl({ version: '0.3.0', browser: 'Chrome 143', status }));
    expect(`${url.origin}${url.pathname}`).toBe(ISSUES_URL);
    expect(url.searchParams.get('title')).toBe('Detection problem on youtube: selector-drift');
    const body = url.searchParams.get('body') ?? '';
    expect(body).toContain('- AdSpeeder: 0.3.0');
    expect(body).toContain('- Browser: Chrome 143');
    expect(body).toContain('- Selectors: 2026.12.15-1');
    expect(body).toContain('adBadgeText=2');
    expect(body).not.toMatch(/watch\?v=|youtube\.com/);
  });

  it('works without a supported tab', () => {
    const url = new URL(buildReportUrl({ version: '0.3.0', browser: 'Firefox 146', status: null }));
    expect(url.searchParams.get('title')).toBe('Problem on a page');
    expect(url.searchParams.get('body')).toContain('- Site: not a supported page');
  });

  it.each([
    ['Mozilla/5.0 (X11) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36', 'Chrome 143'],
    ['Mozilla/5.0 AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 'Edge 143'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 'Firefox 146'],
    ['Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15', 'Safari 26'],
    ['curl/8', 'Unknown browser'],
  ])('browserLabel(%s)', (ua, label) => {
    expect(browserLabel(ua)).toBe(label);
  });

  it('words the popup warning', () => {
    expect(healthMessage('detection-lost')).toMatch(/report a problem/);
  });
});
