"""Offline mastering only. Runtime clients use the checked-in delivery PCM files."""
from functools import lru_cache
from pathlib import Path
from collections import defaultdict
import os
import html
import re
import subprocess
from urllib.parse import quote
import numpy as np
from scipy import ndimage, signal

ROOT = Path(__file__).resolve().parents[2]
MASTERS = (Path(os.environ["LUNETHORN_MASTERS"]) if "LUNETHORN_MASTERS" in os.environ
           else Path(os.environ["LOCALAPPDATA"]) / "Lunethorn" / "masters")
DEST = ROOT / "assets" / "delivery"
HZ = 16000
SOURCES = {}
USAGE = defaultdict(list)
SIZES = {}

# Version 3: threshold in dB above the clip's RMS. Catch isolated loud
# transients without flattening the longer swells of wind, fire or surf.
HEADROOM = {
    "window-rain": 15, "rooftop-rain": 15, "glasshouse-rain": 15,
    "light-drizzle": 16, "forest-rain": 16, "winter-wind": 16,
    "fireplace": 15, "campfire": 15, "glowing-embers": 15,
    "candle-crackle": 16, "log-pop": 18, "page-turn": 18,
    "library-hush": 14, "clock-ticking": 18, "tavern-chatter": 15,
    "simmering-kettle": 15, "airplane-cabin": 15, "night-train": 15,
    "underwater-hush": 16, "dragon-breath": 16, "frog-chorus": 17,
    "crickets": 15, "crystal-hum": 17,
    "cat-purr": 16, "bamboo-leaves": 16, "courtyard-fountain": 16,
    "pen-strokes": 17, "timber-creaks": 17,
}


def tame_peaks(x, headroom):
    # Symmetrical look-ahead. Circular boundaries keep gain continuous at a seam.
    peak = ndimage.maximum_filter1d(np.abs(x), round(.044 * HZ), mode="wrap")
    threshold = rms(x) * 10 ** (headroom / 20)
    gain = (threshold / np.maximum(peak, threshold)) ** .8
    for _ in range(2):
        gain = ndimage.uniform_filter1d(gain, round(.018 * HZ), mode="wrap")
    return x * gain


@lru_cache(maxsize=3)
def source(number):
    page = (MASTERS / f"{number}.html").read_text(encoding="utf-8")
    if not re.search(r'href="https?://creativecommons.org/publicdomain/zero/1.0/"', page):
        raise ValueError(f"Check license for {number}")
    author = html.unescape(re.search(r'<title>Freesound - .* by (.*?)</title>', page)[1])
    title = html.unescape(re.search(r'data-title="(.*?)"', page)[1])
    SOURCES[number] = (author, title)
    return decode(MASTERS / f"{number}.mp3")


def decode(path):
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path),
        "-ac", "1", "-ar", str(HZ), "-f", "f32le", "-",
    ])
    return np.frombuffer(raw, "<f4")


def rms(x):
    return np.sqrt(np.mean(x*x))


def band(x, low, high):
    # Cut handling noise before setting levels. No automatic gain riding.
    sos = signal.butter(2, [low, high], 'bandpass', fs=HZ, output='sos')
    return signal.sosfilt(sos, x)


def excerpt(name, number, start, seconds, speed=1, low=36, high=7400):
    n = round(seconds * HZ)
    ratio = round(speed * 100)
    a = round(start * HZ)
    raw = source(number)[a:a + round(n * ratio / 100)]
    if ratio != 100:
        raw = signal.resample_poly(raw, 100, ratio)
    if len(raw) < n:
        raise ValueError(f"{name} needs more source from {number} at {start}s")
    USAGE[number].append(f"{name} ({start:g}s)")
    x = band(raw[:n], low, high)
    return x / rms(x)


def deliver(name, takes, level):
    if name in SIZES:
        raise ValueError(f"Duplicate sound {name}")
    DEST.mkdir(parents=True, exist_ok=True)
    SIZES[name] = []
    version = 3 if name in HEADROOM else 2
    for i, x in enumerate(takes):
        if version == 3:
            x = tame_peaks(x, HEADROOM[name])
        # Leave headroom for multiple layers. Round off only the tallest impulses.
        scaled = level * x / rms(x)
        ceiling = .34 if name in {"page-turn", "log-pop"} else .62
        pcm = np.round(32767 * ceiling * np.tanh(scaled / ceiling)).astype("<i2")
        if not np.isfinite(x).all() or not pcm.any():
            raise ValueError(f"Bad audio for {name}")
        (DEST / f"{name}-{version}-{i}.pcm").write_bytes(pcm.tobytes())
        SIZES[name].append(pcm.nbytes)


def loop(name, seconds, layers, level=.044, overlap=3, shape=None):
    x = sum(gain * excerpt(name, number, offset, seconds + overlap, *fx)
            for gain, number, offset, *fx in layers)
    if shape:
        x = shape(x)
    deliver(name, [seamless(x, seconds)], level)


def seamless(x, seconds):
    # Join two contiguous stretches of the SAME recording at the wrap point.
    # The smooth cosine easing keeps the slope continuous at each end.
    n = round(seconds * HZ)
    m = len(x) - n
    if not 1 < m <= n:
        raise ValueError("Expected overlapping audio for a continuous loop")
    phase = (1 - np.cos(np.linspace(0, np.pi, m))) * np.pi / 4
    x[:m] = x[n:] * np.cos(phase) + x[:m] * np.sin(phase)
    return x[:n]


def events(name, seconds, edits, level=.043, low=38, high=7100,
           attack=.03, release=.45, echoes=()):
    takes = []
    for number, offset, *speed in edits:
        x = excerpt(name, number, offset, seconds, speed[0] if speed else 1, low, high)
        dry = x.copy()
        for delay, amount in echoes:
            samples = round(delay * HZ)
            x[samples:] += dry[:-samples] * amount
        a, b = round(HZ * attack), round(HZ * release)
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
        x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
        takes.append(x)
    deliver(name, takes, level)


def manifest():
    if HEADROOM.keys() - SIZES.keys():
        raise ValueError("Missing v3 masters: " + str(HEADROOM.keys() - SIZES.keys()))
    lines = ["// Generated by scripts/field/collection.py. Bytes per take at 16 kHz mono.",
             "export const fieldBytes: Record<string, number[]> = {"]
    for name, sizes in sorted(SIZES.items()):
        lines.append(f'  "{name}": {sizes},')
    lines += ["};", "", "export const version3 = new Set(["]
    lines += [f'  "{name}",' for name in sorted(HEADROOM)]
    lines.append("]);")
    (ROOT / "src/lib/fieldBytes.ts").write_text("\n".join(lines)+"\n", encoding="utf-8")
    rows = ["# Field recording credits", "",
            "Each source page identified the recording as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). "
            "We retained the individual page and high-quality MP3 preview in the private masters folder, named by Freesound ID. "
            "The table lists the start of each excerpt before processing. See [the mastering recipe](../scripts/field/collection.py) for edits and levels.", "",
            "| Recording and creator | Acquired | Used in |", "| --- | --- | --- |"]
    for number, (author, title) in sorted(SOURCES.items()):
        label = re.sub(r"[\[\]\|\r\n]", " ", title)
        date = "2026-12-27" if number in (195522, 530908, 721072, 813328, 845591) else "2026-12-28"
        rows.append(f"| [{label} by {author}](https://freesound.org/people/{quote(author)}/sounds/{number}/) | {date} | {', '.join(USAGE[number])} |")
    (ROOT / "docs/field-recordings.md").write_text("\n".join(rows)+"\n", encoding="utf-8")
    print(len(SOURCES), "sources,", len(SIZES), "sounds,", sum(map(len, SIZES.values())), "clips")
