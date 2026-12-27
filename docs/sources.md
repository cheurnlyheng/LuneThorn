# Audio and artwork records

## Field recordings · 28 December 2026

The main collection uses 50 [credited recordings](field-recordings.md) for 56 selectable sounds. These include edited and layered sounds. For example, Dragon breath combines slowed wind and fire, and Crystal hum stretches recorded wind chimes. The 39 recorded loops last 21–43 seconds. The 17 intermittent sounds have three edits each, sometimes drawn from different moments of the same recording. Thunder can retain faint environmental sound. Check for recognizable voices in the crowd tracks, incidental noise and fatigue on headphones before release.

The individual source pages displayed [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Local copies of those pages and the source MP3s stay outside the site. Keep any future material with unclear rights in draft. Review third-party rights and the intended hosting, mixing and offline use before public distribution.

White, pink, brown and green noise are generated from a fixed seed and filters in `scripts/sounds.mjs`. The comparison lab retains its original synthetic fixtures for consistent measurements. Earlier generated approximations have been retired from Studio.

## Reproduction

- Run `npm.cmd run fixtures` to copy the delivery audio and rebuild the four noise clips. A missing recording or mismatched length stops the build. Run `npm.cmd run review` to reproduce [clip durations, RMS, peaks, loop joins and digests](audio-review.csv).
- Only remastering needs Python 3, NumPy, SciPy, FFmpeg and the private source files. Place each numbered MP3 and matching HTML license snapshot in `%LOCALAPPDATA%\Lunethorn\masters` or set `LUNETHORN_MASTERS` to that directory. Run `node scripts/master.mjs` to rebuild the delivery copies, source credits and byte counts. See [the recipe](../scripts/field/collection.py) for offsets, filters and levels.
- The master process decodes to 16 kHz mono, filters each layer and blends loop ends with an equal-power crossfade. One-shots have individual fades. Each sound has a level target and soft peak limiting. The app uses signed 16-bit PCM and adds stereo positioning and effects at playback.
- Version 2 keeps the sound IDs used by saved mixes. Download saved mixes again while online to cache their new files. The four noise sounds keep their version 1 URLs. For later replacements, increment the affected file and catalog versions together.

## Artwork

- The eleven landscape and interior illustrations are drawn in SVG by the modules in `scripts/art` and rendered to WebP under `public/scenery`. The app adds mist and starlight with CSS. The original crescent and flowering thorn in `public/mark.svg` also supply the installation icons and lock-screen artwork.
- Interface icons come from Lucide. Local fonts are Manrope and Cormorant Garamond via Fontsource. Review the installed licenses and notice obligations for distributed libraries including the MP3 encoder before public release.
