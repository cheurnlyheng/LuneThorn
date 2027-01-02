# Audio and artwork records

## Studio collection · 2 January 2027

Studio has 65 sounds across 12 categories. There are 46 continuous loops and 19 intermittent sounds with three takes each. The [clip report](audio-review.csv) covers all 103 files.

Version 3 remasters 23 of the field-based sounds below. The edits include softer fire and paper transients, a narrow cut at 299 Hz in Airplane cabin, and new blends for Window rain, Glasshouse rain and Dragon breath. The peak control uses a circular window so gain stays smooth across loop boundaries.

Five additional sounds use original ambience and effects generated with Sound. Their sources are separate from the CC0 recordings below. [The edits](../scripts/field/textures.py) use five private WAV masters in the `sound-2027-01` subdirectory of the masters folder. Cat purr, Bamboo leaves and Courtyard fountain loop for 26, 25 and 32 seconds respectively. Pen strokes and Timber creaks each use three different excerpts. The Witch’s Library uses Pen strokes and Forgotten Forest uses Bamboo leaves.

## Field recordings · 28 December 2026

The main collection uses 50 [credited recordings](field-recordings.md) for 56 selectable sounds. These include edited and layered sounds. For example, Dragon breath combines slowed wind and fire, and Crystal hum stretches recorded wind chimes. The 39 recorded loops last 21–43 seconds. The 17 intermittent sounds have three edits each, sometimes drawn from different moments of the same recording. Thunder can retain faint environmental sound. Check for recognizable voices in the crowd tracks, incidental noise and fatigue on headphones before release.

The individual source pages displayed [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Local copies of those pages and the source MP3s stay outside the site. Keep any future material with unclear rights in draft. Review third-party rights and the intended hosting, mixing and offline use before public distribution.

White, pink, brown and green noise are generated from a fixed seed and filters in `scripts/sounds.mjs`. The comparison lab retains its original synthetic fixtures for consistent measurements. Earlier generated approximations have been retired from Studio.

## Reproduction

- Run `npm.cmd run fixtures` to copy the delivery audio and rebuild the four noise clips. A missing recording or mismatched length stops the build. Run `npm.cmd run review` to reproduce [clip durations, RMS, peaks, loop joins and digests](audio-review.csv).
- Only remastering needs Python 3, NumPy, SciPy, FFmpeg and the private source files. Place each numbered MP3 and matching HTML license snapshot in `%LOCALAPPDATA%\Lunethorn\masters` or set `LUNETHORN_MASTERS` to that directory. Run `node scripts/master.mjs` to rebuild the delivery copies, source credits and byte counts. See [the recipe](../scripts/field/collection.py) for offsets, filters and levels.
- The master process decodes to 16 kHz mono, filters each layer and blends loop ends with an equal-power crossfade. One-shots have individual fades. Each sound has a level target and soft peak limiting. The app uses signed 16-bit PCM and adds stereo positioning and effects at playback.
- Saved mixes retain their sound IDs. Download affected mixes again while online to cache the new files. Unchanged field recordings keep their version 2 URLs and the noise sounds keep version 1. Stage new files before publishing the updated catalog and keep previous URLs available to cached players.

## Artwork

- The eleven landscape and interior illustrations are drawn in SVG by the modules in `scripts/art` and rendered to WebP under `public/scenery`. The app adds mist and starlight with CSS. The original crescent and flowering thorn in `public/mark.svg` also supply the installation icons and lock-screen artwork.
- Interface icons come from Lucide. Local fonts are Manrope and Cormorant Garamond via Fontsource. Review the installed licenses and notice obligations for distributed libraries including the MP3 encoder before public release.
