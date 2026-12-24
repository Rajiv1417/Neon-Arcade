#!/usr/bin/env python3
"""Builds cards/snd/*.mp3 from CC0 recordings plus a few generated tones.
usage: python3 make.py <open-game-sfx-index checkout> <@fastmotion/sfx package dir> <output dir> <dice-roll-201898.mp3, or - to leave the dice files as they are>
Sources (all CC0 1.0): see cards/snd/CREDITS.md"""
import subprocess, sys, os, glob, json
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100
K, F, OUT, DICE = sys.argv[1] + '/audio/', sys.argv[2] + '/sounds/', sys.argv[3], sys.argv[4]
rng = np.random.default_rng(11)
used = set(); cache = {}

def load(path):
    if path not in cache:
        used.add(path)
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
        x = np.frombuffer(r.stdout, 'f4').astype(float)
        assert len(x) > 100, path
        cache[path] = x / np.abs(x).max()
    return cache[path]

def rec(name, a=None, b=None, r=1.0, hp=0, lp=0):
    """a recording: leading silence cut, optional [a,b] seconds, pitch r, filters"""
    p = glob.glob(glob.escape(K) + name + '.*') or glob.glob(glob.escape(F) + name + '.flac')
    x = load(p[0])
    if a is None:
        a = max(0, np.argmax(np.abs(x) > .06) / SR - .003)
    x = x[int(a * SR):int(b * SR) if b else None].copy()
    if r != 1: x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
    if hp: x = sosfilt(butter(2, hp, 'hp', fs=SR, output='sos'), x)
    if lp: x = sosfilt(butter(2, lp, 'lp', fs=SR, output='sos'), x)
    n = min(len(x), 300); x[-n:] *= np.linspace(1, 0, n); x[:40] *= np.linspace(0, 1, min(40, len(x)))
    return x / np.abs(x).max()

def mix(*parts):
    """parts: (time, gain, samples)"""
    n = max(int(t * SR) + len(x) for t, g, x in parts); o = np.zeros(n)
    for t, g, x in parts: s = int(t * SR); o[s:s + len(x)] += g * x
    return o

T = lambda d: np.arange(int(d * SR)) / SR
def ping(f, d, f2=None):
    t = T(d * 6); e = np.exp(-t / d); fr = f2 + (f - f2) * e if f2 else np.full(len(t), f)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * e * np.minimum(1, t / .001)
def bell(f, d=.2): return mix((0, 1, ping(f, d)), (0, .45, ping(f * 2.01, d * .6)), (0, .25, ping(f * 3.9, d * .3)), (0, .1, ping(f * 6.1, d * .15)))
def wood(f): return mix((0, 1, ping(f, .034, f * .88)), (0, .55, ping(f * 2.43, .017)), (0, .28, ping(f * 4.7, .008)))
def note(f, d, H=(1, .7, .5, .36, .24, .14), vib=.1):
    t = T(d); w = 2 * np.pi * f * t + vib * np.sin(2 * np.pi * 5.5 * t); e = np.minimum(1, t / .012) * np.minimum(1, (d - t) / .06) * (1 - .35 * t / d)
    return sum(h * np.sin(w * (i + 1)) for i, h in enumerate(H)) * e
def noise(d, lo, hi, env):
    x = sosfilt(butter(2, [lo, hi], 'bp', fs=SR, output='sos'), rng.standard_normal(int(d * SR)))
    x *= env(np.linspace(0, 1, len(x))); return x / np.abs(x).max()

C, I, R, N = 'casino-audio/', 'impact-sounds/', 'rpg-audio/', 'interface-sounds/'
wl = lambda i, r=1.: rec(f'{I}impactWood_light_00{i % 5}', r=r, hp=170)
wm = lambda i, r=1.: rec(f'{I}impactWood_medium_00{i % 5}', r=r, hp=130)
click = lambda i, r=1.: rec(f'{C}chips-collide-{i % 4 + 1}', r=r, hp=250)
die = lambda i, r=1.: rec(f'{C}die-throw-{i % 4 + 1}', r=r, hp=140)

S = {}   # name: (loudness dB of the loudest 50 ms, [variants])
def dice(a, b):                                          # one throw out of the owner's dice recording
    x = load(DICE)[int(a * SR):int(b * SR)].copy(); x = x[max(0, np.argmax(np.abs(x) > .06) - 130):]; x[-900:] *= np.linspace(1, 0, 900); return x
if DICE != '-': S['dice'] = -9, [dice(*t) for t in ((1.55, 2.16), (4.45, 5.1), (5.55, 6.16), (6.85, 7.56), (10.69, 11.3))]
S['step'] = -9.5, [mix((0, 1, wl(i, 1.1)), (0, .8, wood(540 + 22 * i)), (0, .25, click(i, .6))) for i in range(4)]
S['open'] = -9, [mix((0, .5, rec('swipes/swipe-fast-firm')), (.13, 1, wm(0, 1.2)), (.13, .6, wood(560)), (.15, .5, bell(1046, .12)), (.24, .5, bell(1568, .14)))]
S['six'] = -11, [mix((0, .8, bell(1318, .14)), (.09, .9, bell(1760, .18)), (.05, .6, rec('shimmers/shimmer-medium-sparkle', 0, .5)))]
S['hiss'] = -8.5, [mix((0, 1, rec('oga-rpg-pack/RPG Sound Pack/NPC/beetle/bite-small2')), (0, .7, wl(3, .8)),
    (.07, 1, noise(1.15, 3200, 7000, lambda u: np.minimum(1, u * 7) * (1 - u) ** .6 * (.68 + .32 * np.sin(u * 105)))),
    (.07, .5, noise(1.0, 1900, 3200, lambda u: np.minimum(1, u * 5) * (1 - u) * (.7 + .3 * np.sin(u * 105)))),
    (.35, .3, ping(900, .16, 160)))]
S['climb'] = -9.5, [mix(*[p for i, f in enumerate((523, 587, 659, 784, 880, 1046, 1318)) for p in ((i * .085, .8, wl(i, 1 + i * .07)), (i * .085, .6, wood(f)), (i * .085, .35, bell(f, .1)))])]
S['cut'] = -8, [mix((0, .5, rec('swipes/swipe-fast-firm')), (.07, 1, rec(f'{I}impactPunch_heavy_00{i}', hp=110)), (.07, .9, wm(i, .85)), (.075, .5, click(i, .5)),
    *[(.2 + j * .085, .45, wl(j, 1.3 - j * .16)) for j in range(4)], *[(.2 + j * .085, .35, ping(f, .045, f * .75)) for j, f in enumerate((740, 560, 400, 290))]) for i in range(2)]
S['home'] = -10, [mix(*[(i * .085, .8, bell(f, .2 + i * .03)) for i, f in enumerate((784, 988, 1175, 1568))], (.2, .6, rec('shimmers/shimmer-medium-bright')), (0, .5, wl(1)))]
S['place'] = -9.5, [mix((0, 1, wm(i, 1.15)), (0, .45, wood(430 + 20 * i)), (0, .3, click(i, .5))) for i in range(3)]
S['take'] = -8.5, [mix((0, .8, click(i, .6)), (0, .9, wl(i, 1.1)), (.095, 1, wm(i + 1, .95)), (.095, .5, wood(360))) for i in range(2)]
S['check'] = -9.5, [mix((0, .8, wm(0)), (.1, .28, note(622, .16)), (.27, .32, note(932, .3)))]
S['strike'] = -8.5, [mix((0, 1, click(i, .55)), (0, .8, wl(i, 1.2)), (0, .4, wood(620))) for i in range(3)]
S['hit'] = -9.5, [mix((0, 1, click(i, .75)), (0, .45, wl(i, 1.7))) for i in range(4)]
S['wall'] = -10, [mix((0, 1, wm(i, 1.1)), (0, .5, wood(400))) for i in range(3)]
S['pocket'] = -8.5, [mix((0, 1, wm(i, .9)), (.07, .8, wl(i, .85)), (.15, .6, click(i, .5)), (.2, .5, wl(i + 1, .8)), (.26, .35, click(i + 1, .5)), (.3, .25, wl(i + 2, .8)), (.16, .3, bell(1175, .12))) for i in range(2)]
S['card'] = -9.5, [rec(f'{C}card-{n}', hp=140) for n in ('slide-1', 'slide-4', 'place-1', 'slide-8')]
S['deal'] = -10, [mix((0, .8, rec(f'{C}card-shuffle', .2, 1.0, hp=140)), *[(.72 + i * .1, .9, rec(f'{C}card-slide-{j}', hp=140)[:int(.12 * SR)]) for i, j in enumerate((1, 4, 2, 5))])]
S['flip'] = -9.5, [rec(f'{C}card-place-{i}', hp=140) for i in (3, 4)]
S['sweep'] = -10.5, [rec(f'{C}card-shove-{i}', hp=140)[:int(.5 * SR)] for i in (2, 4)]
S['ting'] = -11, [mix((0, 1, rec(f'{C}card-slide-2', hp=140)[:int(.12 * SR)]), (.02, .55, bell(1396, .14)))]
S['chip'] = -9.5, [mix((0, 1, rec(f'{C}chips-stack-{i}')), (.07, .9, rec(f'{C}chips-handle-{i}')), (.17, .7, rec(f'{C}chip-lay-1'))) for i in (1, 3)]
S['cash'] = -9, [mix((0, 1, rec('money/money-register')), (.4, .3, bell(2093, .22)), (.42, .7, rec(f'{R}handleCoins')))]
S['pay'] = -9.5, [mix((0, 1, rec(f'{R}handleCoins')), (.12, .6, rec('money/money-coins-pour')), (.3, .5, rec('money/money-coin-drop')))]
S['build'] = -8.5, [mix(*[p for i, t in enumerate((0, .2, .4)) for p in ((t, 1, rec(f'{I}impactPlank_medium_00{i}', 0, .2, r=1.25, hp=170)), (t, .55, rec(f'{I}impactMetal_light_00{i}', r=1.2)))])]
S['jail'] = -8, [mix((0, 1, rec(f'{R}doorClose_3', hp=110)), (.28, .8, rec(f'{I}impactMetal_heavy_001')), (.3, .5, rec(f'{I}impactPlate_heavy_001', hp=120)), (.62, .8, rec(f'{R}metalLatch')))]
S['kismat'] = -11, [mix((0, .8, rec(f'{C}card-place-2', hp=140)), (.08, .9, rec('shimmers/shimmer-medium-sparkle')), *[(.1 + i * .055, .35, bell(f, .16)) for i, f in enumerate((831, 988, 1318, 1760))])]
S['pencil'] = -12, [mix((0, 1, rec('writing-and-drawing/writing-pencil-write', a, a + .3)), (.27, .35, wl(1, 1.5))) for a in (.2, .76)]
S['box'] = -10, [mix((0, .7, rec('writing-and-drawing/writing-pencil-tick')), (.14, .7, wl(0, 1.3)), (.15, .7, bell(988, .12)), (.24, .8, bell(1318, .17)))]
S['call'] = -10, [mix((0, 1, rec('pops/pop-large-in')), (.07, .5, bell(880, .1)))]
S['line'] = -10, [mix(*[(i * .07, .8, bell(f, .17)) for i, f in enumerate((659, 831, 988, 1318))], (.1, .6, rec('shimmers/shimmer-medium-bright', 0, .8)))]
S['right'] = -10.5, [mix((0, .6, rec('pops/pop-medium-in')), (0, .8, bell(1046, .11)), (.075, .9, bell(1568, .16)))]
S['pop'] = -7.5, [mix((0, 1, rec('celebration/celebration-popper', 0, .3)), (0, .7, rec(f'{I}impactPunch_medium_00{i}', r=1.5, hp=200)), (.1, .3, ping(620, .09, 160))) for i in range(2)]
S['bad'] = -11, [mix((0, .55, note(220, .16)), (.18, .6, note(165, .28)), (0, .5, wm(2)))]
S['turn'] = -13, [mix((0, .7, bell(784, .12)), (.1, .8, bell(1046, .16)))]
S['join'] = -11, [mix((0, .5, rec('pops/pop-large-bubble')), (.03, .7, bell(659, .14)), (.13, .7, bell(831, .15)), (.23, .9, bell(988, .22)))]
S['tap'] = -17, [rec('interface/click-tap-medium')]
fan = [(t, .16, note(f * m, d)) for t, f, d in ((0, 523, .13), (.14, 523, .13), (.28, 523, .13), (.42, 784, .42), (.86, 659, .16), (1.03, 784, .8)) for m in (1, 1.26, 1.498)]
S['win'] = -9, [mix(*fan, (.7, .9, rec('celebration/celebration-applause-big', .3, 3.0)), (.42, .5, rec('celebration/celebration-popper')), (1.05, .4, rec('shimmers/shimmer-medium-sparkle')))]
S['lose'] = -11, [mix(*[(t, .5, note(f, d, vib=v)) for t, f, d, v in ((0, 392, .27, .1), (.3, 370, .27, .1), (.6, 349, .27, .1), (.9, 330, .75, 1.5))])]

# ---- events: siren, vehicles, crowd, jokes (sirens and horns are electronic tones in real life too)
def horn(fr, H=9, lo=450, hi=4600):                      # fr: frequency per sample; a loud reflex-horn speaker
    w = 2 * np.pi * np.cumsum(fr) / SR; x = sum(np.sin(w * k) / k ** .8 for k in range(1, H + 1))
    x = np.tanh(1.6 * x); x = sosfilt(butter(2, [lo, hi], 'bp', fs=SR, output='sos'), x); return x / np.abs(x).max()
def room(x, d=.5, wet=.3):                               # street echo
    r = np.random.default_rng(5); n = int(d * SR); ir = r.standard_normal(n) * np.exp(-np.arange(n) / (n / 5)); ir = sosfilt(butter(2, [400, 5000], 'bp', fs=SR, output='sos'), ir)
    y = fftconvolve(x, ir); o = np.zeros(len(y)); o[:len(x)] = x; return o + wet * y / np.abs(y).max()
def env(x, a=.02, r=.08): x = x.copy(); i, j = int(a * SR), int(r * SR); x[:i] *= np.linspace(0, 1, i); x[-j:] *= np.linspace(1, 0, j); return x
def siren():
    t = T(1.95); wail = 640 + 800 * np.sin(np.pi * np.minimum(t / 1.05, 1)) ** 1.3; yelp = 640 + 800 * (.5 - .5 * np.cos(2 * np.pi * (t - 1.05) / .3))
    return room(env(horn(np.where(t < 1.05, wail, yelp)) * (.55 + .45 * np.minimum(1, t / .5)), .03, .12))
def chord(fs, d, **k): return env(sum(horn(np.full(int(d * SR), f), **k) for f in fs), .035, .12)
def glide(f1, f2, d): t = T(d) / d; f = f1 * (f2 / f1) ** t * (1 + .012 * np.sin(2 * np.pi * 7 * T(d))); return env(np.sin(2 * np.pi * np.cumsum(f) / SR) + .18 * np.sin(4 * np.pi * np.cumsum(f) / SR), .02, .05)
def pea(d): t = T(d); tr = np.sin(2 * np.pi * 38 * t); return env((np.sin(2 * np.pi * np.cumsum(2850 + 170 * tr) / SR) + .35 * np.sin(4 * np.pi * np.cumsum(2850 + 170 * tr) / SR)) * (.68 + .32 * tr) + .12 * rng.standard_normal(len(t)), .012, .04)
def wah(f, d): x = note(f, d, vib=.25); t = T(d); lo = sosfilt(butter(2, 700, 'lp', fs=SR, output='sos'), x); m = np.sin(np.pi * np.minimum(1, t / d)) ; return lo * (1 - m) + x * m
clack = lambda i: rec(f'{I}impactMetal_light_00{i % 5}', r=.8, hp=200)
door = mix((0, 1, rec(f'{R}doorClose_3', hp=110)), (.2, .8, rec(f'{I}impactMetal_heavy_001')), (.45, .7, rec(f'{R}metalLatch')))
S['siren'] = -8, [mix((0, .8, siren()), (1.85, 1, door))]
S['free'] = -9.5, [mix((0, .9, rec(f'{R}metalLatch')), (.16, .8, rec(f'{R}doorOpen_1', hp=110)), (.5, .5, bell(1046, .12)), (.6, .6, bell(1568, .16)))]
S['train'] = -8.5, [room(mix((0, .8, chord((311, 370, 466), .42)), (.52, .9, chord((311, 370, 466), .85)), *[(.1 + i * .3 + j, .28, clack(i)) for i in range(5) for j in (0, .085)]), .4, .22)]
S['plane'] = -9.5, [mix((0, .5, bell(659, .3)), (.3, .5, bell(523, .4)), (.45, 1, env(rec('sci-fi-sounds/thrusterFire_000', .2, 2.0, r=1.5, hp=350) * np.sin(np.pi * np.linspace(0, 1, len(rec('sci-fi-sounds/thrusterFire_000', .2, 2.0, r=1.5)))) ** 1.2, .05, .3)), (.45, .12, env(glide(1500, 2700, 1.15), .4, .4)))]
S['ship'] = -9, [room(mix((0, 1, chord((147, 185), 1.15, H=16, lo=200, hi=2200)), (.75, .5, rec('everyday-props/props-splash', hp=200))), .7, .3)]
S['mela'] = -9, [mix((0, .8, rec('music-jingles/jingles_STEEL07')), (.1, .5, rec('money/money-coins-pour')), (.5, .8, rec('celebration/celebration-applause-small', 0, 2.0)))]
S['stamp'] = -9, [mix((0, .5, rec('writing-and-drawing/writing-pen-write', 0, .3)), (.3, 1, rec(f'{I}impactPunch_medium_001', hp=130)), (.3, .8, wm(2, .8)), (.5, .6, rec(f'{R}handleCoins')))]
S['magic'] = -10, [mix((0, .5, rec('swipes/swipe-fast-firm')), (.05, 1, rec('shimmers/shimmer-medium-sparkle')), *[(.05 + i * .05, .4, bell(f, .14)) for i, f in enumerate((1046, 1318, 1568, 2093, 2637))])]
S['shield'] = -9.5, [mix((0, 1, rec(f'{I}impactMetal_heavy_002', hp=150)), (.02, .5, bell(1175, .3)), (.05, .5, rec('shimmers/shimmer-medium-bright', 0, .8)))]
S['steal'] = -9.5, [mix((0, .9, rec('everyday-props/props-zip')), (.32, .7, rec('swipes/swipe-fast-firm')), (.4, .9, rec(f'{R}handleCoins')), (.62, .5, wah(330, .2)))]
S['grab'] = -8, [mix((0, .6, rec('whooshes/whoosh-fast-hard')), (.16, 1, rec('cinematic-hits/cinematic-slam-big', 0, .9, hp=110)), (.16, .8, wm(1, .8)), (.5, .5, rec('money/money-register')))]
S['goal'] = -9.5, [mix((0, .9, rec('notifications/notification-success-fanfare')), (.25, .7, rec('celebration/celebration-applause-small', 0, 1.5)), (.1, .4, rec('shimmers/shimmer-medium-sparkle')))]
S['blast'] = -7.5, [mix((0, .35, noise(.32, 3000, 8000, lambda u: .4 + .6 * u)), (.3, 1, rec('sci-fi-sounds/explosionCrunch_000', hp=110)), *[(.42 + i * .09 + (i % 3) * .02, .7 - i * .06, rec('celebration/celebration-popper', 0, .16)) for i in range(7)])]
S['reveal'] = -9.5, [mix((0, .8, rec('everyday-props/props-box-open')), (.22, .8, rec('celebration/celebration-popper')), (.25, .7, rec('shimmers/shimmer-medium-bright')))]
S['final'] = -9, [mix(*[(i * .24, .9, bell(f, .24)) for i, f in enumerate((1318, 1046, 1318, 1046, 1568))], (0, .5, rec('time/time-alarm', 0, 1.2)))]
S['sad'] = -11, [mix((0, .8, wah(311, .26)), (.29, .8, wah(294, .26)), (.58, 1, wah(277, .62)))]
S['clap'] = -10, [env(rec('celebration/celebration-applause-small', 0, 1.9), .01, .5)]
S['fall'] = -10, [mix((0, 1, glide(1700, 420, .6)), (.6, .9, wm(0, .8)), (.6, .5, rec(f'{I}impactPunch_medium_000', hp=130)))]
S['boing'] = -9.5, [mix((0, 1, rec('bounce-spin-zoom/move-spring')), (0, .4, ping(300, .14, 620)))]
S['swap'] = -9.5, [mix((0, .8, rec('whooshes/whoosh-fast-hard')), (.2, .9, rec('whooshes/whoosh-fast-medium', r=1.2)), (.38, .8, rec('pops/pop-large-in')), (.42, .5, bell(1175, .14)))]
S['whistle'] = -10.5, [mix((0, .9, pea(.16)), (.22, 1, pea(.5)))]
S['gong'] = -8.5, [env(mix((0, 1, env(rec('cinematic-hits/cinematic-metal-big', hp=100), .003, .8)), *[(0, g, bell(f, .7)) for f, g in ((311, .5), (437, .35), (596, .3), (803, .2))])[:int(2.4 * SR)], .001, .7)]
S['drum'] = -9, [mix(*[(i * .038, .22 + i * .035, noise(.05, 700, 5200, lambda u: (1 - u) ** 2)) for i in range(16)], (.63, 1, rec('cinematic-hits/cinematic-drum-big', 0, .7)), (.63, .6, rec(f'{I}impactPlate_heavy_001', hp=300)))]
S['slam'] = -8.5, [mix((0, .5, rec('whooshes/whoosh-fast-medium')), (.12, 1, rec(f'{C}card-place-1', hp=140)), (.12, .9, wm(3, .75)), (.12, .5, rec(f'{I}impactPunch_medium_002', hp=150)))]
S['haha'] = -10, [mix((0, 1, rec('logo-stings/sting-playful-short')), *[(.05 + i * .13, .5, ping(f, .05, f * .7)) for i, f in enumerate((700, 820, 700, 900))])]
S['fire'] = -9.5, [mix((0, 1, rec('whooshes/whoosh-medium-hard')), (.15, .5, noise(.9, 900, 5000, lambda u: (1 - u) ** 1.5 * (.6 + .4 * np.sin(u * 60)))), *[(.2 + t, .35, noise(.02, 1500, 7000, lambda u: 1 - u)) for t in (.03, .11, .16, .27, .33, .46, .58)])]
S['angry'] = -10, [mix((0, 1, chord((415, 523), .2)), (.27, 1, chord((415, 523), .42)))]
S['party'] = -9, [mix((0, 1, rec('celebration/celebration-popper')), (.1, .7, rec('celebration/celebration-confetti')), (.2, .5, env(rec('celebration/celebration-applause-small', 0, 1.3), .05, .4)))]

def loud(x):   # loudest 50 ms, only what a phone speaker can play (above ~350 Hz)
    y = sosfilt(butter(2, 350, 'hp', fs=SR, output='sos'), x); w = 2205; y = np.pad(y, (0, w)); c = np.cumsum(y * y); return 10 * np.log10(((c[w:] - c[:-w]) / w).max() + 1e-12)
def master(x, target):
    x = sosfilt(butter(2, 90, 'hp', fs=SR, output='sos'), x); x = x / np.abs(x).max(); g = 1.0
    for _ in range(40):
        y = np.tanh(x * g) * .93
        if loud(y) >= target or g > 5: break
        g *= 1.07
    if loud(y) > target + .3: y *= 10 ** ((target - loud(y)) / 20)
    e = np.where(np.abs(y) > .004)[0][-1]; y = y[:min(len(y), e + 400)]; y[-300:] *= np.linspace(1, 0, 300); return y, g

os.makedirs(OUT, exist_ok=True); [os.remove(f) for f in glob.glob(OUT + '/*.mp3') if DICE != '-' or not os.path.basename(f).startswith('dice')]
total = 0; idx = {}
for k, (t, vs) in S.items():
    idx[k] = len(vs)
    for i, x in enumerate(vs):
        y, g = master(x, t); f = f'{OUT}/{k}{i}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k' if len(y) < SR * 2 else '72k', '-map_metadata', '-1', f], input=y.astype('f4').tobytes(), check=True)
        total += os.path.getsize(f); print(f'{k}{i:<2} {len(y) / SR:.2f}s loud {loud(y):6.1f} (want {t}) peak {np.abs(y).max():.2f} drive {g:.1f}')
print(json.dumps(idx).replace('"', '').replace(' ', '')); print(total // 1024, 'KB,', len(used), 'recordings')
