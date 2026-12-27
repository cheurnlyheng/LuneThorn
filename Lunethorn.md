# Lunethorn

**Product plan and VS Code Codex handoff · V1 · 27 December 2026**

Lunethorn is a mobile-first ambient sound mixer for focus, relaxation and sleep. A listener should be able to tap a scene, hear it immediately, then change the rain or add a fireplace without learning an audio editor.

## 1. How to use this brief

This document provides project context. Follow the task I give you in VS Code. If I send only this brief, stay in planning mode, inspect the workspace read-only and summarize the first milestone. When I ask to start development, begin with Phase 0 unless I specify a different scope.

- Work in the open repository. Check existing files, instructions, package manager and uncommitted changes before editing. Preserve my work. In a new repository, use TypeScript, one package manager and one lockfile.
- Keep the app runnable between phases. Implement only the requested milestone. Choose routine implementation details yourself and document decisions that affect user experience, cost or platform support.
- Use local development and clearly identified test audio wherever possible. Keep secrets out of the repository. Buying a domain, spending money and publishing a live site are separate decisions.
- At each milestone, report what works, what changed, exact commands for running it in Windows PowerShell, tests run, untested devices, limitations and the next recommended step. Never report simulated or unrun phone tests as passed.

**Suggested first build request to paste when ready**

> Read Lunethorn.md and implement Phase 0 only. Inspect the workspace first. Make the smallest working audio test that can answer the locked-screen playback question. Use local test assets and no paid infrastructure. Run the available tests, then give me the exact steps for testing on my iPhone 15. Leave the rest of the product for later phases.

## 2. Decisions and scope

| Confirmed by the owner | V1 commitment |
| --- | --- |
| Product | Website and installable PWA. Mobile first, English only. Explore browser solutions before considering other platforms. |
| Release | 60 official sounds and 10 playable presets. Expand after launch. Combine real recordings and AI-generated effects. No listener uploads. |
| Listening | Live mixing, individual downloads, offline listening, locked-screen playback, lock-screen controls and immersive relaxation view. |
| Creation | Tap sound cards, adjust sliders and combine multiple variations of one sound family simultaneously. |
| Identity | Guest access. Optional Google or email/password sign-in. Automatically merge guest mixes and favorites on first sign-in. Sync private saves across devices. |
| Sharing | Anyone with a playable link can listen. Private personal libraries. No community feed or public profiles. |
| Administration | Built-in `/admin`. Only the owner has super-admin access. |
| Business | Aim for $0 monthly infrastructure at launch. Domain later. Monetization undecided. Leave ads, billing and subscriptions outside V1. |
| Design | Cozy dark fantasy, illustrated in 2D vectors. Dark navy, purple and lavender. Animated scenery and icons. Refine the design while building. |

**Proposed defaults** include the stack, routes, revocable snapshot links, audio limits, catalog, scene names and test durations below. They can change with evidence. Keep the confirmed decisions intact. A timeline editor, public audio exports and native apps are outside this release.

## 3. Phase 0 first · Can the phone actually play the mix?

**Test case.** On the owner's iPhone 15, play window rain, forest wind and intermittent distant thunder. Change one layer without restarting the others. Lock the screen. Rain and wind should continue, new thunder should still occur and lock-screen pause and resume should work. Hearing just the continuous rain is a partial result.

### Smallest useful prototype

1. Create a development-only test screen with Play, Pause, master volume, three layer sliders, thunder preview, a short layer timer and playback mode selection. Use two loop assets and at least two distinct thunder clips. Use original local fixtures if the final recordings are unavailable. Label synthetic test audio clearly.
2. Create or resume audio from the user's tap. Test live Web Audio first. Log the selected mode, audio state, interruptions, scheduled event times, timer deadlines and recoveries. Hide diagnostics from normal listeners. Ensure a second Play tap never creates duplicate layers.
3. Compare with ordinary media-element playback. Where supported, test Audio Session playback hints and Media Session metadata plus play/pause handlers. Verify actual audio on the locked device. A visible control alone proves little.
4. If live playback is unreliable, test the approved **Sleep Mode** below. Capture the results before choosing the production architecture. Do not build authentication, the dashboard, the full catalog or polished artwork for this experiment.

### Sleep Mode fallback

Offer a deliberate action such as **Prepare for sleep**. While the page is active, render the current mix locally into a temporary playable track. Preserve gain, spatial settings, effects, fades and event timing. Vary thunder choices and spacing, avoid obvious repeats, and audition any loop boundary. Let the listener cancel preparation.

Use a bounded memory budget. Test short rendering windows and incremental encoding into a playable file. Avoid holding a whole night's uncompressed audio in memory or depending on background JavaScript to keep producing the next segment. Test actual codec and playback support before committing to this approach.

Explain that events in a prepared track follow a fixed sequence. Edits require regeneration. A layer that has timed out must remain silent, including on a repeat. Prevent double playback during mode changes. Remove temporary files after use. If the result sounds repetitive, drains the phone, or fails with the screen off, record the limitation and continue testing web options.

### Evidence for choosing a playback mode

| Test | Proposed pass condition |
| --- | --- |
| Foreground | 10 minutes with clean loop boundaries, randomized events and responsive sliders. Removing a layer cancels its scheduled sounds. |
| Background and lock | Test tab changes, app changes and 30 minutes locked. Confirm audible events, timer behavior and lock-screen pause/resume. Follow with an overnight test before advertising sleep reliability. |
| Interruption | Try headphones, Bluetooth disconnect and a call. Recover without a volume jump, overlapping playback or lost settings. Offer a clear Resume action if required. |
| Offline | After caching the test page and all required samples, enable airplane mode, close and reopen, play, lock and resume. Missing assets must be identified. |
| Resource use | Record preparation time, audio gaps, battery change and memory indicators where measurable. Check for growth over repeated start/stop cycles. |

Test Safari and the installed home-screen app separately on iPhone 15. Also cover Android Chrome and Windows Chrome. Use an HTTPS test origin for phone tests. Record OS/browser versions, mode, duration and actual results in `docs/playback-tests.md`. Mark unavailable devices **untested**. A desktop emulator cannot establish phone lock behavior.

**Decision.** Prefer live mixing when it passes. If only the prepared track passes, offer that mode for locked listening and keep live editing for the foreground. If both fail, report the exact cases and remaining web experiments. Keep locked playback listed as unresolved.

## 4. Listener experience

**Example session.** Tap *Rain at the Alchemist's* on Home. Rain starts while the other layers load. Tap **Customize**, then **+ Add Sound** and preview *Distant rumble*. Add it at low volume, set it to Rare, then save the mix. The rain continues while the listener browses My Library.

| Destination | Main interaction |
| --- | --- |
| Home · `/` | Illustrated landing scene, prominent **Open Studio**, focus/relax/sleep filters, ten presets and Continue listening when relevant. Tap a preset to play immediately with a Customize action. |
| Studio · `/studio` | Show the active mix first. Add, adjust, mute, remove, save or share layers. Opening a playing preset preserves the existing audio session. |
| My Library · `/library` | Saved mixes, favorites, individual downloads and recent listening. Show which mixes work offline and which files are missing. |
| Profile · `/profile` | Optional sign-in, account controls, sync status, shared links, download storage and reduced motion. |
| Shared mix · `/mix` | Show scene artwork, mix title, included sounds and **Play**, **Customize**, **Save a copy**. Wait for a tap before starting. No sign-in wall. |
| Admin · `/admin` | Owner-only content management. Keep it out of listener navigation. |

**Mobile.** Four bottom tabs for Home, Studio, My Library and Profile. Keep a compact player above them outside Studio. In Studio, use one persistent master control bar. **+ Add Sound** opens a searchable sheet with categories, Favorites and Offline. A separate preview button lets listeners hear thunder without waiting for the next event. Adding window rain and rooftop rain creates two independently editable layers.

**Desktop.** Library on the left, active mixer on the right and master controls along the bottom. Both layouts use the same playback state. Switching views never starts a second engine.

**Relaxation view.** Fill the viewport with the selected illustrated scene. Fade the controls away while idle. Tap to reveal them and provide an obvious exit. Use an in-page alternative where fullscreen is unavailable. Pause decorative animation while hidden.

**Interaction details.** Crossfade preset changes and offer Undo for a replaced unsaved mix. Restore the last mix paused after a reload. A failed clip gets an inline Retry action while other layers continue. Provide empty, loading, offline, unavailable and interrupted states.

## 5. Art direction

Imagine a warm window in a moonlit forest, thorn vines around a crescent and lavender light falling across an old wooden desk. A possible mark is a crescent wrapped in a single flowering thorn. Try the homepage line *Come in from the rain.*

| Use | Starting color |
| --- | --- |
| Night sky and panels | `#0B1020` and `#151C32` |
| Raised surfaces | `#202943` |
| Purple and active lavender | `#8B5CF6` and `#C4B5FD` |
| Main and secondary text | `#F1F5FF` and `#A5AEC8` |

Use original vector art, layered mist, slow cloud movement and small animated sound icons. Keep motion gentle and avoid flashing lightning. Provide reduced motion, readable contrast, visible focus, labeled sliders and generous touch targets. Refine the style in working screens. No separate mockup phase is needed.

## 6. Studio controls and audio behavior

Keep **Volume**, **Mute** and **Edit** on each layer. Open advanced settings in a mobile bottom sheet. Support removal without muting other layers. Start with conservative default levels and retain headroom for overlapping events.

| Control group | Behavior |
| --- | --- |
| Volume and mute | Independent level per layer. Mute preserves the prior level. Master play/pause and volume affect the full mix. |
| Event timing | For one-shot sounds such as thunder, offer Rare, Occasional, Frequent and editable minimum/maximum intervals. Include Preview now. |
| Distance and direction | Near/far changes level and tone. Stereo pan controls left/right independently. |
| Pitch and speed | Keep both settings distinct. Test pitch-preserving time stretching and independent pitch shifting on phones. A playback-rate change alone couples both. |
| Space | Reverb amount and indoor/outdoor tone. Allow the user to reset effects. |
| Fades | Adjustable fade-in and fade-out. Use short gain ramps on routine edits to avoid clicks. |
| Individual timers | Each layer can fade out and stop separately. Show remaining time. By default, manual pause freezes listen-time timers. |

**Engine design**

- Keep the engine outside React screen lifecycles. Use one audio context and one master output. Save serializable settings separately from audio nodes, buffers, timers and playback state.
- Loop steady sounds at tested boundaries. For events, vary takes and gaps, avoid immediate repeats when alternatives exist and schedule against the audio clock. Cancel future events on mute, stop, removal or preset change. Never replay a backlog on resume.
- Load only required sounds. Reuse buffers, release idle assets and limit decoded memory. Test three, six and ten layers before deciding the mobile limit. Let measured performance guide the cap.
- Keep sound effects, scheduling and per-layer timers consistent between live and prepared playback. If a feature cannot be reproduced, explain it before switching modes.
- Use a versioned mix format. Each layer has its own ID, sound ID, level, mute, interval range where relevant, distance, pan, pitch, speed, reverb, environment, fades and timer duration. The mix stores its name, artwork ID and ordered layers. Keep actual playback position and device volume local.

## 7. Proposed launch catalog

These are sourcing targets. No recordings or finished illustrations are bundled with this brief. Assign a stable ID to each entry. A single sound can have alternate takes without inflating the count of 60 selectable sounds.

| Family | Count | Continuous sounds | Intermittent sounds |
| --- | ---: | --- | --- |
| Rain | 8 | Window rain, Rooftop rain, Tent rain, Tropical rain, Light drizzle, Forest rain, Car roof rain, Glasshouse rain | — |
| Thunder | 8 | — | Distant rumble, Rolling thunder, Sharp crack, Low boom, Mountain echo, Indoor thunder, Dry thunder, Storm swell |
| Wind | 6 | Forest wind, Window draft, Gentle breeze, Winter wind, Coastal wind | Wind gust |
| Fire | 5 | Fireplace, Campfire, Glowing embers, Candle crackle | Log pop |
| Water | 6 | Ocean waves, Woodland stream, Waterfall, Lake shore, Underwater hush | Cavern drip |
| Wildlife | 6 | Crickets, Summer cicadas, Frog chorus | Night owl, Dawn birds, Raven call |
| City | 3 | Distant traffic, City rooftop, Quiet street | — |
| Indoors | 4 | Library hush, Café murmur, Tavern chatter, Simmering kettle | — |
| Transport | 3 | Night train, Airplane cabin, Car interior | — |
| Objects | 3 | Clock ticking | Page turn, Wind chimes |
| Fantasy | 4 | Dragon breath, Enchanted grove, Crystal hum | Fairy bells |
| Noise | 4 | White noise, Pink noise, Brown noise, Green noise | — |

### Ten starter scenes

Numbers are suggested slider percentages after loudness matching. Ranges are example gaps in seconds after a one-shot ends. Tune by ear, especially sleep scenes. Keep sharp thunder opt-in.

| Scene | Use | Starting layers |
| --- | --- | --- |
| The Witch's Library | Focus | Library hush 35, Window rain 50, Page turn 10 (60–150s) |
| Midnight at the Wizard's Tower | Relax | Rooftop rain 55, Window draft 18, Rolling thunder 20 (45–100s) |
| The Sleeping Dragon | Sleep | Dragon breath 18, Glowing embers 35, Brown noise 18 |
| Forgotten Forest | Focus | Woodland stream 45, Forest wind 22, Dawn birds 14 (35–90s) |
| Rain at the Alchemist's | Relax | Glasshouse rain 55, Simmering kettle 18, Candle crackle 22 |
| The Last Tavern | Focus | Tavern chatter 25, Fireplace 45, Log pop 8 (35–80s) |
| Moonlit Ruins | Relax | Gentle breeze 35, Crystal hum 14, Cavern drip 12 (8–24s) |
| Enchanted Mushroom Grove | Relax | Enchanted grove 35, Crickets 18, Fairy bells 8 (70–150s) |
| A Fireplace Beyond the Mist | Sleep | Fireplace 36, Light drizzle 35, Pink noise 12 |
| The Lonely Lighthouse | Sleep | Ocean waves 45, Coastal wind 16, Indoor thunder 8 (120–240s) |

### Sourcing and upload workflow

1. Start with real field recordings and fill gaps with original generated effects. Prefer isolated sounds. Rain baked into every thunder recording would prevent independent control.
2. Candidate recordings to audition include [distant thunder](https://freesound.org/people/sarson/sounds/195522/), [dry thunder](https://freesound.org/people/cognito%20perceptu/sounds/721072/), [window rain](https://freesound.org/people/AderuMoro/sounds/845591/), [forest wind](https://freesound.org/people/Nox_Sound/sounds/530908/) and [fire crackle](https://freesound.org/people/NickTayloe/sounds/813328/). Check the individual license when acquiring a file. [CC0](https://creativecommons.org/publicdomain/zero/1.0/) is the preferred starting point.
3. Keep creator or generator, source URL or generation record, license, acquisition date and evidence of rights for hosting, interactive mixing and individual offline use. Hold unclear items in draft. Apply the same review to artwork.
4. In `/admin`, support single and bulk import, category, tags, artwork, type, level, interval defaults and fade settings. Preserve original masters privately. Compress and loudness-match delivery copies, preserve natural dynamics and audition loop seams on headphones.
5. Preview before publishing. Expose only published assets. Version replacements, preserve stable IDs and warn about referenced mixes before retiring a sound. Include preset editing, category management, draft status and basic usage summaries. Defer a full waveform editor and in-dashboard AI generation.

## 8. Proposed implementation stack

| Area | Starting choice | Responsibility |
| --- | --- | --- |
| Interface | Next.js App Router, React, TypeScript, Tailwind CSS | Static export on Cloudflare Pages. Mobile-first reusable components. |
| State and motion | Zustand, SVG, CSS, Motion where useful | Keep mixer settings and playback status accessible across routes. Lazy-load decorative assets. |
| Audio | Web Audio, HTML media elements, supported audio and media session APIs | Select production behavior from Phase 0 evidence. Evaluate AudioWorklet for processing if needed. |
| Local data | IndexedDB, Cache Storage, service worker, web app manifest | Local saves, downloads, offline reopening and installation. |
| Accounts and records | Supabase Auth and PostgreSQL | Google, email/password, private mix records, sync and publication metadata. |
| Server operations | Cloudflare Pages Functions | Share resolution and revocation, authorized admin actions and upload permissions. |
| Media | Cloudflare R2 Standard | Separate private masters from published, versioned delivery files. Support correct media types, CORS and byte ranges. |
| Processing | FFmpeg on the owner's computer or an admin-only browser worker | Batch processing without an always-on encoding server. Keep large processing tools off listener pages. |
| Email | Resend via Supabase custom SMTP | Public email confirmation and password reset after sender verification. |
| Testing | Vitest and Playwright plus real devices | Audio logic, saved data, navigation, permissions and manual lock checks. |

### Single repository

| Suggested path | Owns |
| --- | --- |
| `src/app/` | Shared app shell, persistent player provider and static route entry points |
| `src/components/` | Accessible controls, sheets, navigation and common artwork |
| `src/features/` | Home, studio, library, sharing, account, admin and relaxation screens |
| `src/audio/` | Engine, scheduler, effects, timers, sleep rendering and browser adapters |
| `src/stores/` | Session state, mix settings and selectors |
| `src/offline/` | Cache rules, downloads, local database and sync queue |
| `src/lib/` | Shared types, validation, catalog access and service clients |
| `functions/api/` | Dynamic server endpoints, separate from the static Next.js export |
| `supabase/migrations/` | Tables, indexes, policies and schema changes |
| `public/` | Installation icons, manifest and small static resources |
| `tests/` and `docs/` | Automated checks, playback results and operational instructions |

Create folders as functionality arrives. Keep original audio, credentials and temporary rendered tracks outside the repository.

## 9. Saving, sharing and access

### Guest to account

Save named guest mixes, favorites and a recoverable draft locally. Label them **On this device**. Show **Saved**, **Syncing** or **Retry** truthfully. A cloud outage should leave the mixer usable.

On first sign-in, automatically import guest creations and union favorites. Use stable local IDs and an account-scoped import record so retries do not duplicate data. Keep both mixes if names match but contents differ. After successful import, prevent another account on the same browser from inheriting those items. On sign-out, clear private account data from view and local account caches while keeping public sound downloads.

Refresh the signed-in library when it opens or regains focus. Queue offline changes by account. Use revision checks on update. Preserve a conflict copy if two devices edit the same mix. Sync named mixes, favorites and suitable preferences. Playback position, current device volume, cached media and active timers stay on the device.

### Proposed shared-link behavior

Share a snapshot of the mix with an unlisted, revocable link. The recipient can listen without signing in. Saving a copy creates an independent mix. Later edits do not change the snapshot. Revoking a link prevents future access through that link and leaves existing personal copies intact.

A static page such as `/mix/#<token>` can read the link and request a snapshot from a server function. Send only the fields required for playback. Validate IDs and ranges against the official catalog. Never accept arbitrary asset URLs. Exclude account details, history and device settings.

Use separate read and management permissions. Signed-in owners manage links under Profile. For guests, keep a separate management credential in the originating browser and explain that clearing browser data may remove revocation access. Rate-limit anonymous creation, exclude link tokens from analytics and keep snapshot responses out of public caches. Show an unavailable state for invalid or revoked links.

### Minimum data model

| Records | Contents and access |
| --- | --- |
| `categories`, `sounds`, `presets` | Catalog order, labels, versions, delivery references, playback defaults, artwork and preset configurations. Public reads limited to published content. |
| `asset_sources` | Private master references and rights records. Admin only. |
| `profiles`, `user_settings` | Account preferences. Owner only. Keep admin authorization separate from editable profile data. |
| `mixes` | Owner, stable ID, title, versioned configuration, revision and timestamps. Private to the owner. |
| `favorites` | Unique account and item pair. Private to the owner. |
| `shared_mixes` | Snapshot, read token reference, ownership or guest management reference, creation and revocation times. Restricted server access. |

Use row-level security on exposed Supabase tables and server-side authorization for privileged operations. Set the sole administrator via trusted configuration. Verify identity and permissions for every write, including direct upload authorization. Keep secret keys server-side. Test with a guest, two unrelated users and the owner. Direct API requests from a non-admin must fail even when the UI is bypassed.

### Offline rules

- Offer **Download** per official sound. Show size, progress, completion, retry and removal. Cache all assets needed by that sound, including selectable takes and required effects. Persist its metadata and version.
- Cache the application shell and enough catalog data to reopen offline. Confirm files still exist before marking a sound available. Support range requests for cached media where the player requires them.
- If a saved mix lacks files, identify each one. Offer **Play available sounds** or individual downloads when connected. Never silently substitute another sound.
- Handle storage pressure, interrupted downloads and browser eviction. Removing a download leaves saved mix settings intact. Avoid caching private APIs, session responses or admin pages. Apply app updates without interrupting playback.

## 10. Development order and acceptance

The owner will make visual decisions during implementation. Review the working mobile layout at each milestone. Source and review assets alongside development.

| Phase | Deliverable | Ready when |
| --- | --- | --- |
| 0 | Audio feasibility | Playback modes are compared with evidence, limitations and a recommended browser path. Manual checks still pending are visible. |
| 1 | App shell and visual system | A user can navigate one-handed at 360 px width, switch views without a restart and install the PWA on supported devices. |
| 2 | Sound studio | Two rain variants and a thunder layer work together. Every control changes the intended layer. A saved mix survives reload. |
| 3 | Home and relaxation | Presets play in one tap. Customize keeps audio running. Relaxation controls disappear and return on tap. Reduced motion works. |
| 4 | Accounts and sharing | A guest's first sign-in merges only once. A second device sees saved mixes. A guest can open and copy a link. Access and revocation tests pass. |
| 5 | Individual downloads | A mix with all its sounds downloaded reopens after an offline cold start. Missing or evicted files have a recovery path. |
| 6 | Admin | Only the owner can import, preview and publish content. One batch can report successes and failures separately. |
| 7 | Launch collection | 60 distinct selectable sounds and 10 complete scenes have working files, rights records, accessible names and reviewed volume balance. |
| 8 | Release review | Complete long playback, real-device, offline, performance, accessibility, privacy, permission and broken-link checks. Report gaps before launch. |

**Automate first.** Use deterministic tests for interval bounds, timer pause/resume, cancellation and non-repetition. Check mix serialization, schema migration, duplicate imports, sync conflicts, invalid shares and the catalog references in every preset. Browser tests should cover guest play to save, shared link to copy, sign-in and offline recovery. Include a check for duplicate audio after navigation.

## 11. Cost and deployment notes

Use a free development subdomain until the owner buys a domain. Keep the development origin stable for offline and sign-in tests. Device-local data belongs to the current origin. Before a domain change, allow people to sync guest mixes or carry them across with a link. Plan for re-downloading audio and updating sign-in redirects.

| Service | Budget assumption to recheck before launch |
| --- | --- |
| [Cloudflare Pages](https://developers.cloudflare.com/pages/functions/pricing/) | Free static requests. Functions share the Workers Free allowance of 100,000 daily requests. Keep ordinary navigation static. |
| [Cloudflare R2 Standard](https://developers.cloudflare.com/r2/pricing/) | Free allowance of 10 GB-month, 1 million Class A and 10 million Class B operations monthly. Egress is free. At 2 MB per delivery file, 60 files total about 120 MB before alternate takes, masters and artwork. |
| [Supabase](https://supabase.com/pricing) | Free tier includes 500 MB database and 50,000 monthly active users. Free projects can pause after inactivity. Keep bulk audio traffic off the database service. |
| [Resend](https://resend.com/docs/knowledge-base/account-quotas-and-limits) | Free transactional allowance of 100 emails daily and 3,000 monthly. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and a [verified sender domain](https://resend.com/docs/dashboard/domains/introduction) before public email verification and recovery. |

The $0 target assumes usage stays inside free allowances. Domain registration, paid generation and overages are separate. Monitor actual usage. Use a Pages Function with an R2 binding during early testing or a custom media domain for production. Avoid production reliance on the rate-limited development endpoint.

### Engineering references

- [iPhone Web Audio interruptions](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state), [lock-screen media controls](https://developer.mozilla.org/en-US/docs/Web/API/Media_Session_API), [audio playback hints](https://developer.mozilla.org/en-US/docs/Web/API/AudioSession) and [offline rendering](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext)
- [Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), [playback rate](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/playbackRate) and [browser storage eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- [Next.js static export](https://nextjs.org/docs/app/guides/static-exports), [Pages Functions routing](https://developers.cloudflare.com/pages/functions/routing/), [R2 bindings](https://developers.cloudflare.com/pages/functions/bindings/) and [public bucket limits](https://developers.cloudflare.com/r2/buckets/public-buckets/)
- [Supabase data protection](https://supabase.com/docs/guides/database/secure-data), [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google) and [R2 upload authorization](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
