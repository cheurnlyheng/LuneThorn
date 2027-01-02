"""Lunethorn field collection. Run with Python, NumPy, SciPy and FFmpeg."""
import numpy as np
from scipy import signal
from master import events, loop, manifest, HZ
from textures import new_textures


def soften(hz, q, db):
    """Blend a narrow cut with the original so the resonance is still present."""
    b, a = signal.iirnotch(hz, q, fs=HZ)
    dry = 10 ** (-db / 20)
    return lambda x: dry * x + (1 - dry) * signal.filtfilt(b, a, x)


# Layer tuples contain gain, Freesound ID, start seconds, optional playback
# ratio and band edges in Hz. Vary periods so scenes don't repeat in lockstep.
def weather():
    loop("window-rain", 41, [(1, 845591, 39, 1, 95, 7100),
                             (.58, 192441, 9, 1, 140, 5300)], .043, 5, soften(325, 2, 5))
    loop("rooftop-rain", 37, [(1, 527499, 10, 1, 60, 5200),
                              (.45, 845591, 144, 1, 115, 1800)], .043)
    loop("tent-rain", 31, [(1, 817155, 13)])
    loop("tropical-rain", 25, [(1, 503167, 1)])
    loop("light-drizzle", 23, [(1, 192441, 52, 1, 130, 6000)], .034)
    loop("forest-rain", 43, [(1, 523391, 14, 1, 96, 6700)], .042)
    loop("car-roof-rain", 27, [(1, 344460, 1.4)])
    # Thin exterior patter, with the rattly window recording high-passed.
    loop("glasshouse-rain", 39, [(1, 523391, 4, 1, 160, 6800),
                                 (.64, 192441, 36, 1, 320, 7200),
                                 (.43, 243781, 15, 1, 720, 5300)], .038)
    loop("forest-wind", 33, [(1, 530908, 2, 1, 100, 5200)], .032, 4)
    loop("window-draft", 35, [(1, 836283, 86, 1, 65, 3000)], .04)
    loop("gentle-breeze", 29, [(1, 530908, 8, .85, 130, 4500)], .032)
    loop("winter-wind", 26, [(1, 534353, 1, .91, 68, 2400),
                             (.65, 836283, 73, 1, 90, 2600)], .036)
    loop("coastal-wind", 43, [(1, 659004, 8, 1, 85, 6000)], .04)
    events("wind-gust", 6, [(836283, 33), (836283, 58), (836283, 122)],
           .046, 65, 4200, 1.4, 1.8)


def thunder():
    # Distant layers keep low-frequency motion while reducing incidental rain.
    events("distant-rumble", 6.5, [(195522, 4.94), (577316, 99.45), (577316, 231)],
           .075, 42, 670, .47, 1.7)
    events("rolling-thunder", 10, [(577316, 15), (396995, 8.7), (577316, 131.6)],
           .056, 31, 720, .68, 2.1)
    events("sharp-crack", 5, [(721072, .57, 1.07), (194364, 13.4, 1.12),
                              (672776, .01, 1.05)], .046, 52, 6400, .012, 1.1)
    events("low-boom", 5.5, [(721072, 4.04, .71), (577316, 99.97, .85),
                             (194364, 13.76, .73)], .052, 25, 240, .2, 1.6)
    events("mountain-echo", 9, [(194364, 13.21, .88), (672776, 0, .74),
                                (195522, 4.8, .85)], .05, 38, 1800, .12, 2,
           echoes=((.41, .29), (1.12, .21), (1.73, .14)))
    events("indoor-thunder", 7, [(577316, 18), (396995, 11.23), (195522, 4.2, .93)],
           .046, 36, 350, .6, 2)
    events("dry-thunder", 6, [(721072, .41), (672776, 0, .93), (194364, 13.4)],
           .048, 40, 5200, .035, 1.5)
    events("storm-swell", 11, [(577316, 95), (577316, 219.7), (577316, 309)],
           .055, 29, 570, 1.7, 2.3)


def water_and_fire():
    loop("fireplace", 29, [(1, 459393, 3, 1, 90, 5900),
                           (.42, 813328, 2, 1, 100, 4200)], .037)
    loop("campfire", 37, [(1, 637524, 114, 1, 115, 6200)], .039)
    loop("glowing-embers", 27, [(1, 181563, 6.5, .83, 115, 4600)], .033)
    loop("candle-crackle", 31, [(1, 622854, 33, 1, 185, 4800)], .03)
    events("log-pop", 1.2, [(459393, 5.32), (459393, 14.03), (459393, 24.96)],
           .034, 95, 6500, .08, .61)
    loop("ocean-waves", 41, [(1, 581444, 2)], .046, 4)
    loop("woodland-stream", 37, [(1, 635442, 9)], .041)
    loop("waterfall", 24, [(1, 565737, 1.2)])
    loop("lake-shore", 39, [(1, 523392, 27)])
    loop("underwater-hush", 21, [(1, 705058, 1, .86, 76, 1250)], .038)
    events("cavern-drip", 1.8, [(496306, 22.22, .78), (496306, 13.92, .71),
                               (496306, 17.24, .85)], .028, 140, 5800,
           echoes=((.038, .16), (.061, .11), (.092, .08), (.145, .04)))


def wildlife():
    loop("crickets", 37, [(1, 704381, 21, 1, 650, 7000),
                          (.43, 704381, 70, .88, 500, 5800)], .019)
    loop("summer-cicadas", 31, [(1, 320113, 3, 1, 350, 7400)], .021)
    loop("frog-chorus", 41, [(1, 265107, 12, 1, 140, 6200)], .033)
    events("night-owl", 2.3, [(871239, 1.65), (871239, 33.75), (871239, 3.28)],
           .031, 150, 1100, .13, .25)
    events("dawn-birds", 4, [(628601, .8), (628601, 5.6), (628601, 10.7)],
           .025, 620, 7400, .32, .5)
    events("raven-call", 1.65, [(170654, .88), (170654, 3.72), (170654, 11.48)],
           .032, 570, 4400, .17, .66)


def human_spaces():
    loop("distant-traffic", 35, [(1, 637857, 93, 1, 52, 1700)])
    loop("city-rooftop", 41, [(1, 371261, 10)])
    loop("quiet-street", 29, [(1, 511762, 10, 1, 70, 5600)], .036)
    loop("library-hush", 37, [(1, 686442, 20, 1, 80, 2550)], .036,
         shape=soften(148, 5, 6))
    # Layer non-aligned crowd recordings to push individual voices into the room tone.
    loop("cafe-murmur", 25, [(1, 509950, 1, 1, 130, 3600),
                             (.74, 437461, 57, .97, 160, 3000)], .034, 2)
    loop("tavern-chatter", 23, [(1, 828867, 8.6, .88, 100, 2100),
                                (.83, 455732, 8.9, .82, 100, 1700)], .037, 2)
    loop("simmering-kettle", 33, [(1, 678060, 74, 1, 155, 6100)], .038)
    loop("night-train", 43, [(1, 576962, 13, 1, 65, 5200)], shape=soften(45, 3, 6))
    loop("airplane-cabin", 29, [(1, 456092, 19, 1, 55, 5100)],
         shape=soften(299, 7, 12))
    loop("car-interior", 37, [(1, 744444, 6, 1, 48, 5300)])
    loop("clock-ticking", 24, [(1, 813355, 9.35, 1, 200, 4800)], .025, .25)
    events("page-turn", 1.4, [(196577, 1.77), (196577, 3.44), (196577, 28.55)],
           .034, 130, 6700, .035, .22)
    events("wind-chimes", 5, [(437337, 6.75), (437337, 11.16), (437337, 32.1)],
           .023, 270, 6900, .23, 1.45)


def breathing(x):
    # Asymmetric breaths, with a short pause and a different pace on each cycle.
    t = np.arange(len(x)) / HZ
    shape = np.full(len(t), .11)
    for onset, length in [(-2, 6), (5, 7.2), (13.6, 5.8), (20.5, 6.4), (28, 7.5)]:
        f = np.clip((t - onset) / length, 0, 1)
        shape += np.sin(np.pi * f**.63)**2
    return x * shape


def fantasy():
    # Sound design from field recordings, without a pitched oscillator or score.
    loop("dragon-breath", 30, [(1, 836283, 38, .56, 70, 1450),
                               (.35, 530908, 4, .68, 140, 1900)], .047, shape=breathing)
    loop("enchanted-grove", 35, [(1, 530908, 6, .73, 90, 4200),
                                 (.42, 705058, 2, .5, 155, 2600),
                                 (.14, 437337, 20, .53, 280, 3600)], .036)
    loop("crystal-hum", 39, [(1, 437337, 40, .31, 180, 1100),
                             (.64, 437337, 54, .39, 250, 1800)], .022)
    events("fairy-bells", 3.5, [(437337, 19.75, 1.22), (437337, 52.5, 1.14),
                                (437337, 65, 1.32)], .021, 700, 7200, .09, 1.2,
           echoes=((.16, .21), (.36, .14)))


if __name__ == "__main__":
    weather()
    thunder()
    water_and_fire()
    wildlife()
    human_spaces()
    fantasy()
    new_textures()
    manifest()
