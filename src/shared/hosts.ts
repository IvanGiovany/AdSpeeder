import type { PlatformId } from './settings';

/**
 * Manifest match patterns per platform. Kept in shared/ so the popup and options pages can
 * check site access without importing platforms/ (layering, §1). `platforms/registry.ts`
 * reads its `matches` from here, so this is the single list of supported hosts (review P4).
 */
export const PLATFORM_MATCHES = {
  youtube: ['*://www.youtube.com/*', '*://m.youtube.com/*', '*://music.youtube.com/*'],
  netflix: ['*://www.netflix.com/*'],
} as const satisfies Record<PlatformId, readonly string[]>;

/** Host of a manifest match pattern such as `*://www.youtube.com/*`. */
export function patternHost(pattern: string): string | null {
  return /^[^:]+:\/\/([^/]+)\//.exec(pattern)?.[1] ?? null;
}

/** The platform whose match patterns cover `hostname`, or null when none does. */
export function platformForHost(hostname: string): PlatformId | null {
  for (const [id, patterns] of Object.entries(PLATFORM_MATCHES) as [
    PlatformId,
    readonly string[],
  ][]) {
    if (patterns.some((p) => patternHost(p) === hostname)) return id;
  }
  return null;
}
