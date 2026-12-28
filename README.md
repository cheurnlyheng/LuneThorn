# Lunethorn

Mobile-first ambient mixer for Windows and phones. The [private preview](https://lunethorn-git-staging-lameizanakis-projects.vercel.app/) uses Vercel and Railway. See [deployment and hosted admin access](docs/deployment.md), the [project plan](Lunethorn.md) and the [local playback lab](http://127.0.0.1:3000/lab). The instructions below cover the separate local test environment.

**Locked-screen reliability remains unresolved.** See [Playwright QA and fixes](docs/qa.md), [release checks](docs/release.md), [phone evidence and listening checklist](docs/playback-tests.md) and [audio sources](docs/sources.md).

## Windows laptop

Use PowerShell and Node.js 24 LTS with npm. Node 24.13.0 and npm 11.6.2 were available here. Use the checked-in npm lockfile. The first install needs internet access.

```powershell
Set-Location 'C:\Users\MSI\Desktop\project\LuneThorn'
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in Chrome. Use **Ctrl+C** to stop. If dependencies and the export are already present, only `npm.cmd start` is needed. Rebuild after changes. Check **Profile → App files** for **Offline ready**. Download your mix in **My Library** and verify its separate offline indicator before testing disconnection. Close all test tabs and reopen once if an older worker is waiting to update.

For code changes use `npm.cmd run dev` at [http://127.0.0.1:3001](http://127.0.0.1:3001). This separate UI development origin has no service worker or local API. Use the built app for sign-in, sharing, administration and offline tests. Stop it before building. Use the static build for all evidence runs.

### Listening to the new recordings

Use Home or Studio for the [recorded collection](docs/field-recordings.md). The playback lab uses the original test fixtures. Try **Start listening**, then **Open Studio** and preview Distant rumble. Compare the window drops with Rooftop rain, listen for the bird calls in Forgotten Forest, and try the page turns in The Witch’s Library. Event previews play immediately while the mixer is playing.

If the app was already installed, open it online, close all Lunethorn tabs and reopen. If the previous moon-and-star logo persists inside the app, pause other Lunethorn tabs, open `/lab.html?update` on the same server and tap **Update and open Home**. Look for a five-petal flower on the crescent in the header. Saved mixes retain their layers and settings. Use **Download mix** again for updated audio before going offline. The new Window storm download is about 3 MB. The app fetches sounds as needed.

### Updating the artwork

The eleven illustrations are included in `public/scenery`. After changing the SVG drawing code in `scripts/art`, run `npm.cmd run art` to refresh them all or `npm.cmd run art -- home` for the landing page alone. Edit `public/mark.svg` to update the logo. Run `npm.cmd run build` to regenerate the app icons and offline cache, then restart the server.

### Automated checks

With Chrome installed, run from this directory. The browser suite starts a temporary loopback server on port 3190.

```powershell
npm.cmd run build
npm.cmd run typecheck
npm.cmd test
npm.cmd run review
npm.cmd run test:owner
npm.cmd run test:a11y
npx.cmd playwright install webkit
npm.cmd run test:browser
npm.cmd run test:soak
```

For Chrome only use `npm.cmd run test:browser -- --project=chrome`. The suite checks playback state, clock movement and stereo output in the live audio graph. The separate soak test runs Chrome with muted speakers for 90 seconds. Use `npm.cmd run test:soak -- 600` for a ten-minute run. Neither test measures speaker output. The Playwright WebKit port on this Windows system lacks Web Audio and failed to decode WAV. Its cache and error handling checks still run. See [the evidence log](docs/playback-tests.md).

## iPhone 15 over local HTTPS

Use a trusted private Wi-Fi network shared by both devices. Keep the laptop awake and connected. After building, open another PowerShell window if the laptop server is still running.

```powershell
Set-Location 'C:\Users\MSI\Desktop\project\LuneThorn'
npm.cmd run phone
```

This starts a private-network test server. It prints the current URLs, a unique **Lunethorn Test** certificate name and its SHA-256 fingerprint. No certificate is installed automatically. If Windows Firewall prompts, allow Node on **private networks only** for this test. No router changes, public tunnel, domain or paid service are needed.

1. In Safari, open the printed **http** URL ending in `:8081/lunethorn.cer`. This port serves only a public certificate. Allow the download.
2. In Settings, open **Profile Downloaded**. Review the profile and inspect its certificate details. Verify it contains only the Lunethorn test certificate. **Compare the entire SHA-256 fingerprint with PowerShell before enabling trust.** Stop if it differs or cannot be verified. The certificate download itself uses plain HTTP. [Apple's profile installation instructions](https://support.apple.com/en-us/102400) describe the eight-minute installation window.
3. Install the verified profile, then go to **Settings → General → About → Certificate Trust Settings**. Enable full trust only for the matching temporary **Lunethorn Test** certificate. This changes device-wide trust. [Apple explains this setting](https://support.apple.com/en-us/102390).
4. Open the printed **https** URL ending in `:8444/` in Safari. Do not bypass certificate warnings. Confirm **Profile → App files → Offline ready**, then run [the listening checklist](docs/playback-tests.md#listening-checklist). Avoid Private Browsing.
5. Separately, in Safari choose **Share → Add to Home Screen**. Enable **Open as Web App** if offered and tap **Add**. [Apple's web app instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27) show the menu. Stop Safari playback before launching the icon. Verify **Offline ready** inside the installed app and repeat the tests there.
6. When finished, copy diagnostics before closing. Stop the server with **Ctrl+C**. Remove the test profile in **Settings → General → VPN & Device Management → Lunethorn Test → Remove Profile**. Remove the test icon if you no longer need it.

The server creates a short-lived local issuer and a certificate for the selected LAN address. Keys stay in process memory. Every restart generates a new issuer, so leave the server running for the whole session. Remove the previous test profile before trusting a new one. An IP change creates a new browser origin and needs a fresh offline check.

If Safari cannot connect, check client isolation on guest Wi-Fi, the Windows private network firewall and the address printed by `ipconfig`. If necessary set `$env:PHONE_IP` to the laptop's actual private Wi-Fi IPv4 address before starting the phone command. Keep the same network and origin for comparisons. If you cannot install a test certificate on this phone, use a separately authorized trusted HTTPS test origin for the contents of `release` and the corresponding API. Nothing has been published.

The older Phase 0 server used ports 8443 and 8080. Its issuer and Home Screen shortcut are separate. Use the new address and certificate shown by the new command. Remove any obsolete test profile and install the new shortcut when testing this build.

## Main app walkthrough

1. On **Home**, tap **Start listening** for a random scene. Tap **Another scene** to switch, or **Open Studio** to adjust the one playing. Explore the illustrated scenes and filter them by Focus, Relax or Sleep. Tap the illustration to play, then Customize to change the mix. Playback continues when moving through the four tabs. The expand button opens the relaxation view. Tap to bring controls back and use the X to leave.
2. **Studio** starts with Window storm if no draft exists. Tap the pencil beside the title to rename the draft, even while it’s empty. Choose **+ Add**, then tap a name or its triangle for a preview of up to eight seconds. Use the square to stop or **+** to add. On desktop the list stays open. Preview also works in My Library under Offline and Favorites. A playing mix gets quieter during a preview. A paused mix stays paused.
3. **Play** starts the full mix. From pause, a layer’s triangle starts just that sound. Tap another to bring it in. The square stops a layer and the speaker mutes it. On an intermittent layer, **Preview** triggers the next sound immediately. Adjust effects and timers with the sliders icon. The X beside a layer removes it. **Clear all** or the X in the bottom player clears the draft and stops playback. Tap **Undo** within 2.5 seconds or use **Undo mix** in Studio to restore the previous mix. Saved copies and downloads stay in My Library. Drafts reopen paused with up to ten layers.
4. **Save**, **Save a copy** and the hearts on scenes and sounds require an account. Sign in or create one to complete the action automatically. Studio saves the mix as it was when you tapped **Save**, including its name and cover. **Continue as guest** keeps the draft without saving or adding a favorite. Edit an existing mix and choose **Update mix** or **Save as new**.
5. **Offline** downloads are separate from saves. Select Download mix on the saved row, or use the arrow next to each sound in Add sound. Check My Library → Offline. Turn on airplane mode with Wi-Fi off, close and reopen, play, lock and resume. A partly downloaded mix lists missing sounds and offers the available layers. Removing downloaded files preserves the save.
6. **Profile** supports a local test email and password of 10–128 characters. Use a unique test password and a test address. This mode has no mail verification or password reset. Guest saves and favorites from older versions still merge on sign-in. Use the same account in the second browser on the other device, then open My Library to sync. Both local servers use the same database on this laptop. Reconnect and sync queued edits before signing out.
7. **Share** makes a fixed snapshot. Open the link in a different browser and save a copy. Under Profile, revoke the link and confirm that the saved copy remains. Guests keep their management key in the originating browser. The link is available only while this server can be reached. For a laptop link on iPhone use the phone's printed HTTPS address followed by the exact `mix/#…` portion of the link. A loopback address on iPhone points back to the phone.

## Local owner access

The first account does not automatically gain privileges. Create your test account, sign in and copy the account ID from Profile. From the project directory in PowerShell run the following command. The prompt expects that exact ID.

```powershell
$ownerId = Read-Host 'Local account ID from Profile'
npm.cmd run owner -- $ownerId
```

Reload [Admin](http://127.0.0.1:3000/admin) while signed in. This command binds the single local owner and refuses to replace an existing different owner. No owner was selected in your actual database during testing. The automated owner test uses a disposable database.

Keep original masters privately. The importer accepts browser-decodable audio up to 32 MB and 60 seconds per source. Batch imports make one draft per file using the same rights declaration. Use separate batches for different rights. Preview, check permissions and publish. A replacement creates a new version. To publish a new scene, build the mix in Studio, then open Admin → Scenes → Create scene. Enter a unique name, choose a category and an illustration, preview the mix and confirm Publish scene. Update a scene is a separate action. Personal photos are excluded from public scenes and shared links. Retiring a referenced sound first requires replacing it in affected scenes. Listener uploads are disabled.

Local accounts, private source metadata, published upload versions and snapshots are stored under `%LOCALAPPDATA%\Lunethorn\local-test`. Browser downloads, history and local drafts stay in the browser. The test API is intended for a trusted private network. See [hosted configuration](docs/deployment.md) before any deployment.

## Phase 0 comparison at /lab

Start at low device volume. Select **Web Audio**, tap **Play**, adjust each slider, then tap **Preview** while playing to identify thunder. Zero thunder cancels pending events. **Wind timer** counts listening time. Set it to **Off** to restore expired wind. Pause freezes the countdown. The circular arrow stops the run and resets elapsed time while keeping the selected levels and timer duration. Switching modes also resets the run.

| Mode | What to listen for |
| --- | --- |
| Web Audio | One context and master gain, two independent loops, 60 seconds of thunder scheduled ahead, a clock-based wind fade. Check thunder well past minute one. |
| Media | Separate native elements. The page requests thunder and applies the wind deadline while callbacks can run. On devices that reject volume changes, the starting gains are baked into the samples. Reset to edit them. Timed wind then mutes without a ramp. |

Open **Diagnostics → Copy log** after each test. Entries show UTC times, requested or scheduled events, clock gaps, playback changes and browser capability hints. They cannot confirm sound reached the speakers. The most recent 350 entries stay in memory until reload. No telemetry is sent.

## Playback lab implementation

- The standalone lab keeps its original test harness. React reads Zustand state from `src/stores`. Browser objects, clocks and mode transitions stay in `src/audio` outside React. The lab stores only its own versioned settings. Use Studio for effects, spatial controls and saved mixes.
- `scripts/fixtures.mjs` deterministically generates two looping noise textures (10 s rain, 12 s wind), three distinct four-second rumble envelopes and test icons. These original synthetic fixtures use no recordings or music. The build writes 16 kHz mono signed 16-bit PCM. The browser checks byte counts, constructs Web Audio buffers or wraps samples as WAV blobs. Fixture files are regenerated locally and ignored by source control.
- The offline app shell includes the lab and its fixtures. Lab media uses local blob URLs. Cache repair fetches missing files online. The lab stops and lists missing fixtures when offline. Studio sounds are downloaded separately.
- The app and the lab use different playback engines and formats. Record the test surface alongside each result.
