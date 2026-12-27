# Phase 0 playback evidence

**Decision pending.** Use Web Audio for the first hands-on test at `/lab`. It provides independent gain control and can schedule an upcoming wind fade and thunder without waiting for each callback. A long suspension can exhaust the 60-second scheduling window. Media is the comparison. The fixed-track Sleep experiment has been retired. Its results below are historical. The later phases use Web Audio provisionally. Repeat the checks in [Studio](release.md#studio-listening-tests) before choosing a production path.

## Original lab results · 27 December 2026

The laptop runs Windows 11 Home Single Language 10.0.26300. Browser runs were automated and headless. No speaker, headphone or lock-screen listening result was inferred from JavaScript.

| Device and environment | Mode and duration | Observation |
| --- | --- | --- |
| Windows Chrome 159.0.8154.113 | Web Audio, 15 s of timer plus pause | Play twice created one pair of loops. The rain edit, preview, cancellation, frozen pause, resume and expiry indicators passed. |
| Same Chrome | Media, seconds | Rain, wind and preview reported playing. Pause, resume and switching worked. A separate simulated fixed-volume device and simulated Media Session handlers passed. Real hardware controls remain untested. |
| Same Chrome | Sleep, first seconds of both lengths | Cancel and regenerate worked. A timed 1,980 s mono WAV measured 63.36 MB and took 1.47 s to prepare in one run. Playback advanced. File size excludes decoder and browser overhead. |
| Same Chrome | Three separate muted pages, 186 s each | Web Audio reached 3:05 with 17 scheduled cues including future events. Media reached 3:06 with 13 thunder requests. Sleep wrapped to 0:05. At a rain loop and the Sleep boundary the browser logged waiting followed by playing in the same millisecond. Check both seams by ear. No audible result was measured. |
| Same Chrome | Offline, fresh page in same browser context | Reopened from cache, ran Web Audio and prepared Sleep. Removing rain produced a named error. Reconnecting and retrying restored the cache. No OS restart or airplane mode was tested. |
| Windows Playwright WebKit 27.2, build 2413 | Browser capability and offline checks, seconds | Offline reopening, preparation and missing-file recovery worked. No AudioContext was available. Media returned NotSupportedError and the prepared WAV failed playback despite a positive format hint. Three playback checks skipped. This port does not establish Safari behavior. |
| Windows laptop | HTTPS smoke check | Generated temporary credentials on loopback. A client using the generated public certificate verified the host and got HTTP 200. Wi-Fi routing, firewall and iOS certificate installation remain untested. |
| iPhone 15 Safari | Home and The Witch’s Library in foreground | Owner confirmed both played after a loading failure on 28 December. Lab comparisons and locked playback remain untested. iOS version pending. |
| iPhone 15 Home Screen web app | All modes | **Untested** · test separately after installation. |
| Android Chrome | All modes | **Untested** · device and versions pending. |
| Windows Chrome, manual | All modes | **Untested** · audible seams, long runs, interruptions, physical media keys and screen lock. |

Automated checks passed for the static build, TypeScript and eight Vitest cases. Playwright recorded nine passing checks and three skips. These include UI, error reporting and offline tests. During initial setup, Chrome received empty HTTP 204 responses for local WAV requests. The final build loads exact-length raw PCM samples and constructs WAV resources in memory. A separate retry race was fixed by rechecking offline status after fixture loading finishes.

## Studio follow-up · 27 December 2026

On Windows, a separate [90-second Chrome foreground test](qa.md#foreground-playback-beyond-the-scheduling-window) measured five completed thunder signals, including one after the first minute. The wind timer expired while rain continued. The test used muted headless Chrome. Actual lock-screen behavior remains untested.

## Listening checklist

Use the [Windows and iPhone setup instructions](../README.md). Run **Web Audio first**, then **Media**. Complete each iPhone run in Safari and separately from the installed icon. Keep a single player active. Reset between runs and note the actual start time.

1. **Identify the layers.** Start quietly with the timer off. Play rain, wind and thunder. Lower rain to zero, listen to wind, restore rain and do the same with wind. Tap Preview during playback. In volume-limited Media, set levels before playback and reset before editing.
2. **Listen for 10 minutes in the foreground.** Check rain every 10 s and wind every 12 s for seams. Thunder lasts 4 s with 6–14 s gaps. Check for varied takes. Change one level without a restart or doubled sound. Set thunder to zero for at least 30 s and make sure all future events stop. Restore it.
3. **Check listening time.** With a fresh 15 s wind timer, play 5 s, pause for 10 s and resume. Expect about 10 s of wind left. Confirm that only wind fades or mutes, and stays off. Reset the run before continuing.
4. **Change tabs and apps.** Run at least two minutes in each with the timer off. Note late or missing thunder, gaps, stopped loops and how playback recovers on return. Check for a burst of missed events.
5. **Lock for 30 minutes with the wind timer off.** Keep listening. Check both loops and multiple fresh thunder events after minute one and near the end. Use lock-screen pause and resume while locked. Confirm actual silence, then the return of the complete mix. Mark rain alone or visible but ineffective controls as partial. Note missing controls separately.
6. **Repeat the lock test with a 120 s wind timer.** Start a fresh run and lock promptly. Confirm wind stops at about two listening minutes while rain and new thunder continue. Check again beyond three minutes. Keep foreground setup time short.
7. **Interrupt playback.** Try headphones, Bluetooth disconnect and a call. Check volume, settings, doubled sounds and whether a Resume tap is needed. Record a failure if recovery requires a reload.
8. **Try an offline cold start.** Wait for Offline ready in the exact browser or installed app under test. Enable airplane mode and make sure Wi-Fi is off. Fully close and reopen the app or reopen the same bookmarked HTTPS URL. Start audio, lock and resume. Record any missing files, failed controls or browser errors.
9. **Record resource use.** Copy Diagnostics before closing or reloading. Measure battery before and after. Note warmth, gaps and memory if measurable. Repeat ten play, pause and reset cycles and check for growth or overlapping playback. After a successful 30-minute test, run an overnight test with the timer off before claiming sleep reliability.

The log shows schedules and browser activity. The listening notes determine whether a test passed. A paused track or muted timer can still show media controls.

## Record each run

Copy this block for each browser, mode and scenario. Include only relevant diagnostic lines.

```text
Date and local time / tester
Device / OS version / browser version / Safari tab or installed app
Mode / scenario / audio output / starting levels / wind timer
Actual listening duration / locked duration / online or offline
Rain and wind heard / last new thunder heard while locked
Timer expected and actual / loop seam / gaps or repeats
Lock pause and resume heard / interruption and recovery
Preparation time / battery before and after / memory if available
Result (pass, partial, fail or untested) / relevant UTC log lines
```

## Review gate

Prefer live mixing if the phone evidence supports it. If Web Audio and Media both fail, keep lock support unresolved and isolate the cause with a single native track, audio-session settings and longer audio-clock scheduling tests. Do not treat a desktop result as a phone pass.
