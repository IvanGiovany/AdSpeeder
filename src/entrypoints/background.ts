import { defineBackground } from 'wxt/utils/define-background';
import { browser } from '../shared/browser';
import { createLogger } from '../shared/logger';
import { onMessage, type TabStatus } from '../shared/messaging';
import {
  installDefaultSettings,
  migrateStoredSettings,
  resetSettings,
  setSettings,
  TOGGLE_COMMAND,
  toggleEnabled,
} from '../shared/settings';
import { getStatsSummary, recordStatsBatch, resetStats } from '../shared/stats';

const BADGE_COLOR = '#2f7a22';

const log = createLogger('background');

export function badgeText(status: TabStatus): string {
  if (status.phase === 'skip') return 'SKIP';
  const showsRate = status.phase === 'boosting' || status.phase === 'contested';
  return showsRate && status.rate !== null ? `${String(status.rate)}x` : '';
}

export default defineBackground({
  type: 'module',
  // Listeners are registered synchronously so the MV3 service worker wakes up for them.
  main() {
    browser.runtime.onInstalled.addListener(({ reason }) => {
      const task =
        reason === 'install'
          ? installDefaultSettings()
          : reason === 'update'
            ? migrateStoredSettings()
            : Promise.resolve();
      task.catch((error: unknown) => {
        log.error(`settings ${reason} failed`, error);
      });
    });

    void browser.action.setBadgeBackgroundColor({ color: BADGE_COLOR });

    browser.commands.onCommand.addListener((command) => {
      if (command !== TOGGLE_COMMAND) return;
      toggleEnabled().then(
        (next) => {
          log.info(`panic shortcut: AdSpeeder ${next.enabled ? 'on' : 'off'}`);
        },
        (error: unknown) => {
          log.error('panic shortcut failed', error);
        },
      );
    });

    onMessage({
      'tab-status': async ({ status }, sender) => {
        const tabId = sender.tab?.id;
        if (tabId === undefined) return;
        await browser.action.setBadgeText({ tabId, text: badgeText(status) });
      },
      'stats-batch': async ({ batch }) => {
        await recordStatsBatch(batch);
      },
      'reset-stats': async () => {
        await resetStats();
        return undefined;
      },
      'get-stats': () => getStatsSummary(),
      'set-settings': ({ patch }) => setSettings(patch),
      'reset-settings': () => resetSettings(),
    });
  },
});
