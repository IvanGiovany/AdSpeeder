# Real-site release checklist (review P10)

Automated tests use local copies of the players. Before an official release, run these on
the real sites with the build you plan to ship. Record each result (pass / fail / not seen)
and any notes in `docs/selector-log.md`. A failure blocks the release until it is fixed.

**Setup.** Build (`npm run build`), load the unpacked extension, and turn on debug logging in
Settings. Use an account that gets ads and no other ad blocker. If something fails, press
**Report a problem** in the popup and also export the debug events.

Run the YouTube list in **Chrome**, **Edge** and **Firefox**. Run Netflix in at least Chrome
and Firefox.

## YouTube (www.youtube.com)

| #   | Check                                                                                              |
| --- | -------------------------------------------------------------------------------------------------- |
| Y1  | Pre-roll ad: sped up and muted within a moment of starting                                         |
| Y2  | After the pre-roll: the video starts at your speed (set 1.5x beforehand) with sound on             |
| Y3  | The video itself is never fast: watch the first 10 s after every ad                                |
| Y4  | Two ads in a row ("1 of 2"): both sped up, sound stays off between them, restored after the second |
| Y5  | Skippable ad: if the player stops on **Skip**, the icon shows SKIP, Enter skips, and sound is back |
| Y6  | Unskippable ad: plays through and the video continues on its own                                   |
| Y7  | Mid-roll ad in a long video: sped up, then the video resumes at your speed                         |
| Y8  | Live stream with an ad: muted only, speed unchanged                                                |
| Y9  | Change speed with the player menu during an ad: AdSpeeder stops fighting it and keeps your choice  |
| Y10 | Unmute during an ad: stays unmuted                                                                 |
| Y11 | Click another video during an ad: the new video plays normally                                     |
| Y12 | Switch tabs during an ad and come back: state is correct                                           |
| Y13 | Press Alt+Shift+A during an ad: speed and sound come back at once; press again to turn back on     |
| Y14 | Popup: status line, stats count up after ads, no health warning on a normal session                |
| Y15 | m.youtube.com and music.youtube.com: a pre-roll is sped up and restored (or note "no ads seen")    |

## Netflix (Experimental, ad-supported plan)

| #   | Check                                                                                               |
| --- | --------------------------------------------------------------------------------------------------- |
| N1  | Turning Netflix on in Settings asks for netflix.com access; denying leaves it off                   |
| N2  | Ad break: sped up and muted; no player error at 16x (if errors, try 8x and 4x and note which works) |
| N3  | After the break: the episode plays at your speed with sound, and does not speed up again later      |
| N4  | Set Netflix's profile language to Spanish (or another language): ads are still detected             |
| N5  | Intro / recap / next-episode prompts are left alone with default settings                           |
| N6  | Turning Netflix off releases netflix.com access (browser's extension details page)                  |

## Store readiness

- [ ] Remote CI green on the release tag
- [ ] Support contact, hosted privacy policy (docs/PRIVACY.md), screenshots
- [ ] Firefox add-on id in `wxt.config.ts` confirmed as permanent before the first AMO upload
- [ ] Safari: build on macOS (CI tag job) or leave Safari out of this release
