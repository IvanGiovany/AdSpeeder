import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { ADAPTERS, type AdapterDefinition } from '../../src/platforms/registry';
test('generated manifest includes every registered adapter and only allowed permissions', () => {
  const manifest = JSON.parse(readFileSync('.output/chrome-mv3/manifest.json', 'utf8')) as {
    permissions: string[];
    host_permissions: string[];
    optional_host_permissions?: string[];
    content_scripts: { matches: string[] }[];
  };
  expect(manifest.permissions).toEqual(['storage']);
  // P7: experimental platforms are optional hosts, asked for when the user turns them on.
  const required = ADAPTERS.filter((a: AdapterDefinition) => !a.experimental).flatMap((a) => [
    ...a.matches,
  ]);
  const optional = ADAPTERS.filter((a: AdapterDefinition) => a.experimental).flatMap((a) => [
    ...a.matches,
  ]);
  expect(manifest.host_permissions.sort()).toEqual(required.sort());
  expect((manifest.optional_host_permissions ?? []).sort()).toEqual(optional.sort());
  for (const adapter of ADAPTERS)
    for (const match of adapter.matches) {
      expect(manifest.content_scripts.some((script) => script.matches.includes(match))).toBe(true);
    }
});
