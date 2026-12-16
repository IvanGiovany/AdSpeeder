import {
  test as base,
  chromium,
  type BrowserContext,
  type Page,
  type Route,
} from '@playwright/test';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const EXTENSION = resolve(ROOT, '.output/chrome-mv3');

/**
 * P7: Netflix's hosts are optional permissions that a real user grants from the options page,
 * through a browser prompt Playwright can't answer. The tests load a copy of the build whose
 * manifest has them granted up front; the release build itself is untouched (manifest.spec.ts
 * checks that one).
 */
function grantedCopy(): string {
  const dir = mkdtempSync(resolve(tmpdir(), 'adspeeder-e2e-'));
  cpSync(EXTENSION, dir, { recursive: true });
  const file = resolve(dir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as {
    host_permissions?: string[];
    optional_host_permissions?: string[];
  };
  manifest.host_permissions = [
    ...(manifest.host_permissions ?? []),
    ...(manifest.optional_host_permissions ?? []),
  ];
  delete manifest.optional_host_permissions;
  writeFileSync(file, JSON.stringify(manifest));
  return dir;
}
const FIXTURES = resolve(ROOT, 'tests/fixtures');

/** `?v=<scenario>` â†’ fixture file, served as https://www.youtube.com/watch?v=<scenario>. */
const SCENARIOS: Record<string, string> = {
  'ad-pod': 'youtube-ad-pod.html',
  ssai: 'youtube-ssai.html',
  'ssai-preroll': 'youtube-ssai-preroll.html',
  'ssai-preroll-nobridge': 'youtube-ssai-preroll-nobridge.html',
  live: 'youtube-live.html',
};

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
};

export interface LogEntry {
  t: number;
  what: string;
  value?: unknown;
  /** The video's currentTime and duration when the entry was logged. */
  ct: number | null;
  dur: number | null;
}

/**
 * Serves local fixtures for www.youtube.com and aborts everything else. Combined with the
 * host-resolver rule below, no request can reach a real server (CLAUDE.md: tests never
 * contact youtube.com or netflix.com).
 */
function serve(route: Route, blocked: string[]): Promise<void> {
  const url = new URL(route.request().url());
  // Packaged extension modules are local resources, not site network access.
  if (url.protocol === 'chrome-extension:') return route.continue();
  if (!['www.youtube.com', 'www.netflix.com'].includes(url.hostname)) {
    blocked.push(url.href);
    return route.abort('blockedbyclient');
  }
  let file: string | null = null;
  if (url.hostname === 'www.netflix.com' && url.pathname.startsWith('/watch/')) {
    file = resolve(FIXTURES, 'netflix-ad-break.html');
  } else if (url.pathname === '/watch') {
    const name = SCENARIOS[url.searchParams.get('v') ?? ''];
    if (name) file = resolve(FIXTURES, name);
  } else if (url.pathname.startsWith('/__fixtures/')) {
    const candidate = resolve(
      FIXTURES,
      decodeURIComponent(url.pathname.slice('/__fixtures/'.length)),
    );
    if (candidate.startsWith(FIXTURES + sep)) file = candidate;
  }
  if (!file || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
  return route.fulfill({
    status: 200,
    contentType: TYPES[extname(file)] ?? 'application/octet-stream',
    body: readFileSync(file),
  });
}

export const test = base.extend<{ context: BrowserContext; blocked: string[] }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures require the destructuring
  blocked: async ({}, use) => {
    await use([]);
  },
  context: async ({ blocked }, use) => {
    if (!existsSync(resolve(EXTENSION, 'manifest.json'))) {
      throw new Error('No Chromium build found: run `npm run build:chrome` first.');
    }
    const extension = grantedCopy();
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium', // new headless mode, which supports extensions
      headless: true,
      args: [
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
        '--autoplay-policy=no-user-gesture-required',
        '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost',
      ],
    });
    await context.route('**/*', (route) => serve(route, blocked));
    if (context.serviceWorkers().length === 0) await context.waitForEvent('serviceworker');
    await use(context);
    await context.close();
  },
});

export { expect } from '@playwright/test';

/**
 * Opens a scenario and waits until the extension's MAIN-world bridge answers a probe. (It no
 * longer marks the page outside Safari (P2), so the test asks it instead.)
 */
export async function openScenario(context: BrowserContext, scenario: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`https://www.youtube.com/watch?v=${scenario}`);
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const nonce = 'e2e-ready';
        const onMessage = (event: MessageEvent<{ type?: string; nonce?: string }>) => {
          if (event.data.type === 'probe-result' && event.data.nonce === nonce) resolve(true);
        };
        window.addEventListener('message', onMessage);
        window.postMessage({ ns: 'adspeeder', type: 'probe', nonce }, location.origin);
        setTimeout(() => {
          window.removeEventListener('message', onMessage);
          resolve(false);
        }, 200);
      }),
  );
  // Give the isolated content script time to read settings and bind the player.
  await page.waitForTimeout(300);
  return page;
}

/** Plays the fixture timeline in real time and returns its event log. */
export function runScenario(page: Page): Promise<LogEntry[]> {
  return page.evaluate(() =>
    (window as unknown as { AdFixture: { run(): Promise<LogEntry[]> } }).AdFixture.run(),
  );
}

/**
 * Media seconds played between the entries at times `from` and `to`, from the logged
 * currentTime. A `src` entry restarts the count at 0 (new source); any other backwards step
 * is the looping clip wrapping around, counted as (duration âˆ’ last) + current.
 */
export function mediaAdvanced(log: LogEntry[], from: number, to: number): number {
  let total = 0;
  let last: { ct: number; dur: number | null } | null = null;
  for (const e of log) {
    if (e.t < from || e.t > to || e.ct === null) continue;
    if (e.what === 'src') {
      last = { ct: 0, dur: null };
      continue;
    }
    if (last !== null) {
      const dur = e.dur ?? last.dur;
      if (e.ct >= last.ct) total += e.ct - last.ct;
      else if (dur !== null) total += dur - last.ct + e.ct;
    }
    last = { ct: e.ct, dur: e.dur };
  }
  return total;
}

/** Time of the first entry matching `what` (and `value`, if given) at or after `after`. */
export function at(log: LogEntry[], what: string, value?: unknown, after = 0): number {
  const entry = log.find(
    (e) => e.t >= after && e.what === what && (value === undefined || e.value === value),
  );
  if (!entry) {
    const suffix = value === undefined ? '' : ` = ${JSON.stringify(value)}`;
    throw new Error(`no '${what}'${suffix} in log`);
  }
  return entry.t;
}
