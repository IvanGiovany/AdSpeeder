import { describe, expect, it } from 'vitest';
import { ADAPTERS } from '../../src/platforms/registry';
import { PLATFORM_MATCHES, platformForHost } from '../../src/shared/hosts';

describe('shared host list', () => {
  it('is what the registry uses for every adapter', () => {
    for (const a of ADAPTERS) expect(a.matches, a.id).toEqual(PLATFORM_MATCHES[a.id]);
  });

  it('maps every registered host to its platform', () => {
    expect(platformForHost('www.youtube.com')).toBe('youtube');
    expect(platformForHost('m.youtube.com')).toBe('youtube');
    expect(platformForHost('music.youtube.com')).toBe('youtube');
    expect(platformForHost('www.netflix.com')).toBe('netflix');
  });

  it('returns null for hosts that are not registered', () => {
    expect(platformForHost('youtube.com.evil.example')).toBeNull();
    expect(platformForHost('www.google.com')).toBeNull();
    expect(platformForHost('')).toBeNull();
  });
});
