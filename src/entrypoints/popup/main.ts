import { browser } from '../../shared/browser';
import { platformForHost } from '../../shared/hosts';
import { browserLabel, buildReportUrl, healthMessage } from '../../shared/report';
import { sendMessage, sendTabMessage, type TabStatus } from '../../shared/messaging';
import {
  getSettings,
  subscribeSettings,
  SPEED_OPTIONS,
  type Settings,
  type SettingsPatch,
} from '../../shared/settings';
import {
  preserveControlFocus,
  createToggle,
  createSelect,
  pageLifetime,
  showError,
} from '../../ui/components';
import { formatCount, formatDuration, formatRate, formatStatus } from '../../ui/format';
const signal = pageLifetime();
const controls = document.getElementById('controls');
let settings: Settings;
let status: TabStatus | null = null;
let controlsLifetime = new AbortController();
signal.addEventListener(
  'abort',
  () => {
    controlsLifetime.abort();
  },
  { once: true },
);
function render() {
  if (!controls) return;
  const restoreFocus = preserveControlFocus();
  controlsLifetime.abort();
  controlsLifetime = new AbortController();
  const change = (patch: SettingsPatch) => {
    void sendMessage({ type: 'set-settings', patch }).catch(showError);
  };
  const life = controlsLifetime.signal;
  controls.replaceChildren(
    createToggle({
      label: 'AdSpeeder on',
      checked: settings.enabled,
      onChange: (enabled) => {
        change({ enabled });
      },
      signal: life,
    }),
    createSelect({
      label: 'Ad speed',
      value: settings.speed,
      options: SPEED_OPTIONS.map((value) => ({
        value,
        label: formatRate(value),
        disabled: status?.maxRate != null && value > status.maxRate,
        title: 'Limited by this player or browser',
      })),
      onChange: (speed) => {
        change({ speed });
      },
      signal: life,
    }),
    createToggle({
      label: 'Mute during ads',
      checked: settings.mute,
      onChange: (mute) => {
        change({ mute });
      },
      signal: life,
    }),
  );
  restoreFocus();
  const limit = document.getElementById('limit');
  if (limit)
    limit.textContent =
      status?.maxRate != null
        ? `Current player ceiling: ${formatRate(status.maxRate)}. Speed is checked when an ad starts.`
        : 'Speed is checked when an ad starts.';
}
/** Drives the coloured block beside the status line (theme.css `.status[data-phase]`). */
function statusPhase(access: boolean): string {
  if (!settings.enabled) return 'off';
  if (!access) return 'access';
  return status?.phase ?? 'none';
}
const SPLASHES = ['Ads go zoom!', 'Less waiting!', 'Speedrun the ads!', 'Back to the video!'];
const splash = document.getElementById('splash');
if (splash) splash.textContent = SPLASHES[Math.floor(Math.random() * SPLASHES.length)] ?? '';
let origins: string[] = [];
const grant = document.getElementById('grant');
grant?.addEventListener(
  'click',
  () => {
    if (origins.length > 0)
      void browser.permissions
        .request({ origins })
        .then(() => refresh())
        .catch(showError);
  },
  { signal },
);
document.getElementById('report')?.addEventListener(
  'click',
  () => {
    const url = buildReportUrl({
      version: browser.runtime.getManifest().version,
      browser: browserLabel(navigator.userAgent),
      status,
    });
    void browser.tabs.create({ url }).catch(showError);
  },
  { signal },
);
async function refresh() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let next: TabStatus | null = null;
  let access = true;
  let platformOff = false;
  origins = [];
  if (tab?.url) {
    const url = new URL(tab.url);
    const platform = platformForHost(url.hostname);
    // P7: a platform the user hasn't turned on needs no access yet; say how to turn it on.
    if (platform && !settings.platforms[platform]) {
      platformOff = true;
    } else if (platform) {
      origins = [`*://${url.hostname}/*`];
      access = await browser.permissions.contains({ origins });
    }
  }
  if (!tab?.url) {
    const manifest: unknown = browser.runtime.getManifest();
    const raw =
      typeof manifest === 'object' && manifest !== null && 'host_permissions' in manifest
        ? manifest.host_permissions
        : [];
    const declared = Array.isArray(raw)
      ? raw.filter((v: unknown): v is string => typeof v === 'string')
      : [];
    access = await browser.permissions.contains({ origins: declared });
    if (!access) origins = declared;
  }
  if (tab?.id !== undefined && access && !platformOff)
    next = await sendTabMessage(tab.id, { type: 'get-status' }).catch(() => null);
  if (next?.maxRate !== status?.maxRate) {
    status = next;
    render();
  } else status = next;
  const label = document.getElementById('status');
  if (label) label.dataset.phase = statusPhase(access);
  if (label)
    label.textContent = !settings.enabled
      ? 'AdSpeeder is off'
      : platformOff
        ? 'This site is off · turn it on in Settings'
        : !access
          ? 'Access needed · grant access or enable this site in Safari settings'
          : formatStatus(status);
  if (grant) grant.hidden = access;
  const health = document.getElementById('health');
  if (health) {
    const issue = settings.enabled ? (status?.health ?? null) : null;
    health.hidden = issue === null;
    health.textContent = issue ? healthMessage(issue) : '';
  }
  const stats = await sendMessage({ type: 'get-stats' });
  const target = document.getElementById('stats');
  if (target) {
    target.replaceChildren();
    for (const [label, value] of [
      ['Today', stats.today],
      ['All time', stats.allTime],
    ] as const) {
      const cell = document.createElement('div');
      cell.className = 'slot';
      const name = document.createElement('span');
      name.className = 'slot-label';
      name.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = formatDuration(value.secondsSaved);
      const count = document.createElement('span');
      count.className = 'slot-sub';
      count.textContent = `${formatCount(value.adsSeen)} ads sped up`;
      cell.append(name, strong, count);
      target.append(cell);
    }
  }
}
/** P8: often enough for a live status line, without keeping the background awake. */
const REFRESH_MS = 1500;
async function start() {
  settings = await getSettings();
  render();
  subscribeSettings(
    (next) => {
      settings = next;
      render();
      void refresh().catch(showError);
    },
    { signal },
  );
  await refresh();
  const timer = setInterval(() => {
    void refresh().catch(showError);
  }, REFRESH_MS);
  signal.addEventListener(
    'abort',
    () => {
      clearInterval(timer);
    },
    { once: true },
  );
}
void start().catch(showError);
