# Lunethorn QA report

28 December 2026 · Windows 11 · Local phone build `lunethorn-test-816e5b667881`

**Verdict** — Ready for a private device trial. Keep background playback and overnight reliability open until the [listening checks](playback-tests.md) pass on hardware.

## Studio controls and playback

Sleep mode was removed from Studio and the lab. Sleep on Home still filters scenes. Follow the [walkthrough](../README.md#main-app-walkthrough) to test preview, individual playback and clearing a mix.

- Playwright passed 60 tests with no failures. Windows WebKit skipped ten audio tests requiring playback capabilities unavailable in that environment. Chrome measured audio output for downloaded previews and layer playback. The picker tests also cover switching and canceling previews, a failed fetch and retry, paused timers, touch sizing, undo and saved mix persistence.
- TypeScript and 15 unit tests passed. Axe found no violations on 14 screens. A 90-second Chrome run observed one remaining loop after the timed layer expired and two completed thunder signals scheduled past 60 seconds.
- Repeated WebKit tests confirmed a navigation timing bug on the first tap after update. After the fix, six fresh sessions opened My Library correctly. Chrome and WebKit also updated with a simulated stale tab open.
- The running HTTPS server returned the expected 78 cached resources and updater. All 94 served audio files matched the review hashes. The local session uses the existing server’s asset paths to keep its temporary certificate valid. Newly started servers now refresh the file index on rebuild.
- A physical iPhone retest is still needed for listening quality, screen locking and interruptions.

## Earlier results for `lunethorn-test-a49e90f08c09`

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Playwright Chrome 159 | 29 | 0 | 0 |
| Playwright WebKit 27.2 for Windows | 22 | 0 | 7 |
| Vitest | 14 | 0 | 0 |

The browser suite passed 51 cases with seven skips in about one minute. All four interface tests passed in both Chrome and WebKit. Windows WebKit did not provide Web Audio and could not play the lab WAV. Its seven skips cover the three lab playback tests, live navigation, Sleep playback, the layer timer and the stereo signal test. WebKit on Windows cannot establish Safari behavior on iOS.

The static build, TypeScript, audio review of all 94 clips and isolated owner import test passed. The owner test verified that two valid drafts survived a corrupt file in the same batch. The Chrome axe scan found zero violations under the configured rules across 14 states. Keyboard-only use, VoiceOver and the authenticated owner screens still need manual review.

## Safari update follow-up · 28 December

The owner reported that Home and The Witch’s Library failed to load audio on iPhone Safari, then confirmed both played after a short diagnostic. The previous logo remained visible. The HTTPS server returned all 94 current recordings with matching checksums. The previous Library hush URL returned 404. No failed device request was captured, so the cause is unconfirmed. Lock-screen behavior remains untested.

The follow-up build `lunethorn-test-840632840794` adds an explicit update at `/lab.html?update`, falls back to the network on download-cache lookup errors and retries transient audio fetch failures once. TypeScript, all 17 unit tests and 10 targeted browser checks passed. Chrome and Windows WebKit also switched from a simulated older worker to the current one with a stale tab open. The table above records the earlier full suite.

### Lock-screen logo

The owner saw the old moon and star on the iPhone lock screen after updating. The old and new logos shared a URL. The follow-up build `lunethorn-test-8cd6f3d7bbda` gives the player artwork, manifest icons and Apple touch icon a revision derived from the artwork. The active phone server returned the new flowering crescent. Chrome confirmed the playback artwork URL in live and Sleep modes and loaded the 512 px image offline. Eight targeted browser cases passed and two audio cases were skipped in Windows WebKit. Confirm the actual iPhone display after updating and starting a fresh session. Scene-specific covers are not enabled.

## Listening review

The local server returned 94 files totaling 51,057,600 bytes. All matched the [review digests](audio-review.csv). Chrome opened all ten scenes in a phone-sized viewport without request failures or script errors. Recorded loops and event takes load on demand. The app shell remains separate.

Short listening checks covered the rain and stream loop joins, three distant thunder edits, animal calls, fire, chimes, page turns and combinations from the ten scenes. The final pass lowered Forest wind and brought out Distant rumble. The crowd edits have residual room noises and voices. The 16 kHz mono sources favor memory use over full-band stereo detail. Full-length listening, device speakers and headphone comfort still need checking.

For the private comparison on this laptop, open `%LOCALAPPDATA%\Lunethorn\listening\Lunethorn-before-and-after-v2.mp3`. Each pair plays the old clip first. Rooftop rain starts at 0 seconds, Dawn birds at 9.2, Rolling thunder at 18.4, Woodland stream at 27.6, Crickets at 36.8 and Page turn at 46. Short samples are level matched for comparison. Listen in Studio for the actual levels and timing.

## Reproduced and fixed

| Impact | Steps and observed behavior before the fix | Regression check |
| --- | --- | --- |
| High | Immediately favorite Forest wind, then favorite a scene. WebKit could discard the first change as the guest library finished loading. | Guest startup reads local data immediately. Library writes wait for initial loading. Both favorites and reduced motion survive reload. |
| Medium | Save a mix, mute wind, customize another scene and choose Undo. Studio restored the layers but lost the update target. | Undo keeps the saved ID. Updating leaves one library entry. A deleted entry is no longer offered as an update target. |
| Medium | Open a shared link. Its layer names were missing before playback. | The shared page lists layers in order and waits for a tap. A slower response for an older link cannot replace the current link. |
| Low | Remove every sound and open relaxation view. Play remained available on an empty mix. | Both player views disable playback and the engine entry points ignore an empty mix. |

Chrome's live output test meters the left and right channels after the master compressor. It passed three consecutive trials and the final suite. The test checks independent panning, mute and unmute, zero master gain, restoration, thunder preview and silence after removing the last audible layer. It does not capture the physical speakers.

Touch tests covered 360 × 800, 393 × 852, 852 × 393 and 1280 × 800, including 90-character mix names, navigation, hidden relaxation controls and tap-to-reveal. The download failure test deliberately returns an error for the middle of three takes and checks rollback and retry. Only that test blocks service workers so Playwright can intercept the request consistently. The other offline cases use the real worker and Cache Storage.

### Foreground playback beyond the scheduling window

The 90-second Playwright soak test with the recorded collection passed in muted Chrome 159.0.8154.113 at 393 × 852. Window storm began with two loops. The 15-second wind timer expired and one loop remained. Five completed thunder sources produced measurable audio. Two started after the initial 60-second scheduling window. The last finished at 82.89 seconds on the audio clock. No layer errors appeared. This measures source activity in a foreground browser only.

## Interface review

On the [phone home page](screens/home.png) and [desktop home page](screens/landscape.png), Chrome and WebKit reopened the app offline and decoded all eleven illustrations, the [flowering crescent](../public/mark.svg) and the three installation icons. They also checked that Open Studio stayed in view without horizontal scrolling at widths of 320, 393, 768 and 1366 pixels. Chrome verified that **Listen to rain** started playback and **Open Studio** kept the three layers playing. The WebP files use 2.54 MB in the offline cache.

On desktop, tabbing from the navigation used to take listeners through every sound before reaching the mixer. **Skip to mix controls** appears on keyboard focus and moves focus to **Add sound**. Chrome completed the path from Listen to rain through Open Studio, Skip to mix controls and Add sound to the search field using only Tab and Enter.

Both engines checked the top and bottom of the scrolled editor at 320 × 568, 360 × 800, 393 × 852 and 852 × 393. The tests confirmed that Apply and Close were visible and received pointer input, the dialog had no horizontal overflow and Escape restored keyboard focus.

The [mobile mixer](screens/studio.png) keeps the scene visible above the controls. Icons and labeled sliders identify each layer alongside category colors. The [desktop mixer](screens/desktop.png) keeps the sound list above the player at 1366 × 825. Add sound focuses that list on desktop and opens a sheet on phones. Clear filters recovers from an empty search.

The [layer editor](screens/editor.png) keeps Close and Apply changes in reach while the controls scroll. Pan shows the direction and distance from center. The [saved library](screens/library.png) groups Download mix, Edit and Delete below each title. Play and Pause stay beside the title. Editing the current saved mix keeps its playback running. Moving between pages clears stale notices.

The screenshots came from Playwright Chrome with reduced motion and test data. Mobile screenshots use a 393 × 852 viewport. Check reachability on the actual iPhone with its onscreen keyboard open, especially when naming a mix or searching for sounds. Check the portrait and landscape safe areas from the installed app too.

## Defensive checks

- Playwright checked sign-out across open tabs, a second account with an empty library, the offline cache contents, owner-only routes and snapshot revocation using temporary local data. No real accounts or public targets were used.
- The local server, static export and hosted function code share a header policy for framing, object embedding, form destinations, referrers, MIME handling and unused device permissions. Playwright checked local HTML and API responses and compared them with the exported rules. The policy does not restrict all script sources. The implementation follows [OWASP response header guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html) and accounts for [Cloudflare's separate handling of function responses](https://developers.cloudflare.com/pages/configuration/headers/).
- `npm.cmd audit --omit=dev` reported zero known production dependency vulnerabilities at test time. This covers the dependency advisory database only. No penetration test was performed. Hosted authentication, database policies, storage and deployed headers remain unverified. See [hosted checks](hosting.md).

## Reproduction

Follow [Automated checks](../README.md#automated-checks). For the new browser tests, run `npm.cmd run test:browser -- qa.spec privacy.spec ux.spec` from the project directory after building. The test server uses an isolated database. Playwright writes failure screenshots and diagnostic details under `test-results`. Keep the laptop awake during long runs.
