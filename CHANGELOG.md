# Changelog

## Unreleased

- YouTube: content is never sped up when it loads while the ad markers are still clearing;
  the new source is boosted only once it is confirmed to be an ad (D35).
- YouTube: when an ad has played out and the player waits on Skip, your speed and sound come
  back, the Skip button gets keyboard focus (press Enter), and the badge shows SKIP (D35).
- YouTube selectors `2026.12.15-1` from a live capture: pod index, clean-player badge, skip
  button.
- Netflix asks for site access only when you turn it on, and recognises the ad label in more
  languages (D36).
- Netflix is on by default and no longer labelled Experimental; its site access is part of
  the install (D38, owner 2026-12-16; real-account testing still pending).
- New: detection health warning, Report a problem, and the Alt+Shift+A on/off shortcut (D37).
- Fixes: settings changes from the popup and Settings no longer overwrite each other; a late
  reset to 1x after an ad is undone once; speed changes between pod ads are kept; stale crash
  markers are ignored; debug exports keep error messages; fewer page fingerprints outside Safari.
- Tests: the pod e2e overrun check no longer fails on timer jitter.

- Netflix (Experimental): if the player re-applies the ad speed shortly after an ad, AdSpeeder
  now puts your speed back (D34). Buffering stalls during a boosted Netflix ad halve the ad
  speed for the rest of that break instead of starving the stream. Unverified on a live account.

- Allow Experimental Netflix ad speed up to 16x at the owner's request, with browser rejection
  fallback preserved. Live Netflix playback at 16x remains unverified.

- Updated Netflix's ad signal to the captured `ads-info-text` label (`Ad`) and added a local
  content-state regression check. Other Netflix selectors and real playback remain unverified.

## 0.2.0 — 2026-10-30 (review candidate)

- Netflix Experimental adapter with `2026-10-30-provisional` selector chains and local fixture;
  every chain is UNVERIFIED pending live DOM capture. Disabled by default; rate hint 4x.
- Minimal popup/options, light/dark themes, subtle motion with reduced-motion support,
  live settings, local stats, debug events/export, thresholds and host-access guidance.
- Added manifest, Netflix, UI, performance and hardening regression checks; release instructions.
- Preserved D22 SSAI handling and D25 two-stage restoration with the Chromium drain allowance.

## 0.1.0

- Initial MV3 scaffold, platform-neutral engine and YouTube adapter (Phases 0–3).
