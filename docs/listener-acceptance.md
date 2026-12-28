# Listener acceptance checks

28 December 2026 · Windows · Local build `lunethorn-test-08a62ae399fd`

Rebuild with `npm.cmd run build` and run `npm.cmd run test:browser`. The listener journeys live in [listener.spec.ts](../tests/browser/listener.spec.ts). The preview signal check lives in [controls.spec.ts](../tests/browser/controls.spec.ts).

| Journey | Acceptance criterion |
| --- | --- |
| Find a sound | All 60 built-in sounds appear under 12 headings. Category filtering changes the groups. Clearing text keeps the category selected. |
| Use Favorites | Search for “cafe mur”, favorite Café murmur, open Favorites and add it to Studio. It survives reload. Removing a final favorite removes its heading. |
| Listen offline | Download Window rain, disconnect, find it under Rain, then remove it. The empty state replaces the last group. |
| Use a short landscape screen | Reach the final sound under Noise at 568 × 320 with its heading visible and no horizontal scrolling. |
| Reach the layer limit | The tenth layer disables Add on sound rows. Preview stays available. Remove a layer, replace it and reopen the draft. |
| Save and edit | Reload a saved mix, remove one layer and update it. Save a copy and edit the copy independently. |
| Receive a link | Play, pause and resume in Chrome. Save once, reload the link and customize without changing the saved copy. |
| Check preview audio | Chrome checks for a live audio signal and silence after stopping each of 60 previews. The draft and layer count stay unchanged. Only the preview take is tested for intermittent sounds. |

## Device follow-up

On iPhone, repeat the browsing, preview and saving journeys in Safari and the installed app with a real keyboard and headphones. Check that the sticky heading never obscures the selected sound. Listen for unexpected clicks and changes in volume. The automated signal test cannot evaluate recording quality, loudness comfort or playback while locked.
