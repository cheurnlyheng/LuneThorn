# Lunethorn local release review

28 December 2026 · Windows 11 · [Setup and walkthrough](../README.md) · [Playback log](playback-tests.md)

**Ready for hands-on testing.** Locked playback is unresolved. Try live Web Audio first for independent controls. Compare native Media in the lab if new events stop. Keep the results for each browser, installation and playback mode separate.

## Milestones

| Phase | In the local build | Still to verify |
| --- | --- | --- |
| 0 | Isolated [comparison lab](playback-tests.md) at `/lab` with Web Audio and native media modes | Long listening, interruptions and physical lock controls |
| 1 | Installable app shell, local fonts, original scenery, four tabs, persistent player and 360 px layout | Install and update on actual phones, touch targets and safe areas |
| 2 | Live layers, independent effects, interval scheduling, timers, paused draft recovery, preview and per-layer playback | Phone capacity, preview volume, artifacts and seam quality |
| 3 | Ten playable presets, filters, recent listening, Customize, Undo, relaxation view and reduced motion | Artwork review and manual motion and focus checks |
| 4 | Guest saves, test email accounts, merge, revision sync and revocable snapshot links | Two physical devices, hosted Google and email flows, recovery and delivery |
| 5 | Individual downloads with alternate takes, mix downloads, partial playback, removal and retry | Airplane mode after an OS restart, eviction and interrupted transfers on devices |
| 6 | Owner gate, batch drafts, rights metadata, preview, versioned publication and preset editing | Hosted permissions and final rights review |
| 7 | 60 sounds across 12 families, 43 loops and 17 events with three takes each | Headphone review of every take, delivery rights and comfort of the processed fantasy layers |
| 8 | Build, local permissions, automated browser, audio and accessibility checks | Physical-device evidence, overnight playback, production privacy and performance review |

## Evidence

- The static build and TypeScript checks passed. The build generated an offline shell of 81 resources (5.81 MB before HTTP compression). Unit tests passed all 14 cases. The review script checked duration, level, loop joins and distinct file hashes across [94 clips](audio-review.csv). Short excerpts of the new [recordings](field-recordings.md) were auditioned in combinations from all ten scenes. Full-length listening with live effects remains open.
- [Playwright QA](qa.md) recorded 51 passes and 7 skips using installed Chrome 159 and Windows WebKit 27.2. Tests covered navigation, editor reachability, keyboard focus, no duplicate sources, saved mixes, shares and revocation, isolated sign-in, offline reopening, media ranges, missing-file recovery and restricted routes. Chrome exercised 3, 6 and 10 layers, a pause-aware timer and a stereo signal check. The WebKit build lacks Web Audio and could not play the lab WAV. Its seven unsupported playback cases were skipped.
- The owner integration test used an isolated database, reported a corrupt WAV between two successful imports, published one and checked its served bytes. A loopback HTTPS client verified the temporary test issuer and received HTTP 200. Neither test configured the owner's phone or account.
- The local server returned all 81 offline resources successfully. The 94 served audio files matched their review digests. Chrome entered the playing state for each of the ten scenes without request or script errors. Local documentation file links resolved.
- The Chrome axe scan reported zero violations across 14 states using its WCAG 2.0 and 2.1 A and AA rules at 360 px with reduced motion. These included a populated library, a signed-in profile and an available shared mix. Admin showed the access gate. Review the owner interface manually too.

## Studio listening tests

1. Follow the [setup guide](../README.md). Open Studio in a fresh browser to load **Window storm**. If a different draft is present, save it first. Use Window rain at 55%, Forest wind at 35% and Distant rumble at 28% with 6–14 second gaps. Start quietly. Keep only one player running.
2. Play live for ten minutes. Adjust, mute and restore each layer. Preview a rumble. Remove the event and confirm it stays silent. Add it back. Check individual left and right pan, distance, indoor tone, reverb, pitch at constant speed, speed at constant pitch, fades and reset. Save and reopen. Check that playback resumes only on request.
3. With all timers off, switch tabs and apps, then lock for 30 minutes. Listen for both continuous layers and fresh rumble after the first minute and near the end. Pause and resume on the lock screen. Note gaps, late events, double playback and any recovery prompt. A missing layer or ineffective control is a partial result.
4. Repeat with **Forest wind → Edit → Stop layer after → 15 seconds**. Pause after five seconds for ten seconds. Wind should have about ten listening seconds left. For a second locked test use five minutes. Check that rain and new events continue after wind stops.
5. Pause the mix. Preview a downloaded sound, add it, and play the layer by itself. Try Play mix, stop one layer, then remove it. Clear the player from Home, check Undo and verify the saved mix and downloads remain.
6. Download the saved mix, confirm offline availability, disconnect completely and reopen. Repeat play, lock and resume. Remove one download, confirm its name appears and try the available layers. Reconnect and repair. Check that removing a download preserved the save.
7. Test wired or Bluetooth headphones, a disconnection and a call. Compare 3, 6 and 10 layers for slow controls, heat, dropouts and battery use. Ten is a provisional ceiling. Repeat ten start and stop cycles. After successful 30-minute runs, repeat overnight without a timer.
8. Record observations in the [run template](playback-tests.md#record-each-run). Repeat separately on Windows Chrome, iPhone 15 Safari, the installed iPhone app and Android Chrome. All physical lock tests are pending. Use the lab for diagnostic logs.

## Before a public release

Review every [source and license](sources.md) and the [hosting checklist](hosting.md). Test with a guest, two independent users and the owner. Verify that one user cannot read another's library, that signed-out users cannot recover private content on a shared device, and that revoked links fail in a fresh browser. Check direct API denials, update behavior during playback, keyboard-only use, VoiceOver, zoom, orientation and memory pressure. Verify the final hosted routes, email links and OAuth redirects. No hosted infrastructure was activated.
