"""Original Sound ambience and foley, kept separate from the CC0 recordings."""
import numpy as np
from scipy import signal
from master import MASTERS, HZ, band, decode, deliver, rms, seamless


def recording(name, low, high):
    return band(decode(MASTERS / "sound-2027-01" / (name + ".wav")), low, high)


def cut(x, start, end):
    return x[round(start * HZ):round(end * HZ)].copy()


def gestures(name, x, regions, level):
    takes = []
    for parts in regions:
        pieces = []
        for start, end in parts:
            y = cut(x, start, end)
            y *= signal.windows.tukey(len(y), min(.4, .18 / (end - start)))
            pieces.append(y / rms(y))
        takes.append(np.concatenate(pieces))
    deliver(name, takes, level)


def new_textures():
    # Reduce the 28 Hz fundamental without losing the natural breathing rhythm.
    purr = recording("music-32s-28fc7c4342c0", 54, 2600)
    detail = band(purr, 160, 1800)
    purr += .58 * detail * rms(purr) / rms(detail)
    deliver("cat-purr", [seamless(cut(purr, 4, 32), 26)], .046)

    # Remove the branch impact at 17.8 s using a short equal-power crossfade.
    leaves = recording("music-38s-0cd4f4d442cc", 180, 6600)
    a, b = cut(leaves, 7.5, 17), cut(leaves, 19, 38)
    phase = np.linspace(0, np.pi / 2, HZ)
    a[-HZ:] = a[-HZ:] * np.cos(phase) + b[:HZ] * np.sin(phase)
    deliver("bamboo-leaves", [seamless(np.concatenate([a, b[HZ:]]), 25)], .033)

    water = recording("music-36s-65d0fa5efb4e", 110, 6200)
    deliver("courtyard-fountain", [seamless(cut(water, 1, 36), 32)], .038)

    pen = recording("music-35s-ad9d6d50a272", 240, 6300)
    gestures("pen-strokes", pen, [
        [(.45, 1.13), (2.02, 2.61), (3.72, 4.49)],
        [(9.99, 10.72), (17.54, 18.33)],
        [(5.53, 6.28), (7.61, 8.35), (19.17, 19.77)],
    ], .032)
    timber = recording("music-42s-e4f4d3d31b42", 75, 3500)
    gestures("timber-creaks", timber, [
        [(3.1, 7.3)], [(9.6, 13.9)], [(21.3, 25.5)],
    ], .034)
