#!/usr/bin/env python3
"""Builds cards/snd/*.mp3 from CC0 recordings plus a few generated tones.
usage: python3 make.py <open-game-sfx-index checkout> <@fastmotion/sfx package dir> <output dir>
Sources (all CC0 1.0): see cards/snd/CREDITS.md"""
import subprocess, sys, os, glob, json
import numpy as np
from scipy.signal import butter, sosfilt
SR = 44100
K, F, OUT = sys.argv[1] + '/audio/', sys.argv[2] + '/sounds/', sys.argv[3]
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
def dice(i):                                             # shaken in the hand, thrown, bounces on wood, settles
    sh = [(.40, .72), (.60, .92), (1.02, 1.34)][i]
    return mix((0, .8, rec(f'{C}dice-shake-{i + 1}', *sh)), (.30, 1, rec(f'{C}dice-throw-{i + 1}', hp=150)), (.30, .55, wm(i)),
               (.39, .9, die(i, 1.05)), (.47, .5, click(i, .62)), (.52, .55, wl(i + 1, 1.15)), (.585, .35, click(i + 1, .7)), (.63, .3, wl(i + 2, 1.3)))
S['dice'] = -9, [dice(i) for i in range(3)]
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

os.makedirs(OUT, exist_ok=True); [os.remove(f) for f in glob.glob(OUT + '/*.mp3')]
total = 0; idx = {}
for k, (t, vs) in S.items():
    idx[k] = len(vs)
    for i, x in enumerate(vs):
        y, g = master(x, t); f = f'{OUT}/{k}{i}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k' if len(y) < SR * 2 else '72k', '-map_metadata', '-1', f], input=y.astype('f4').tobytes(), check=True)
        total += os.path.getsize(f); print(f'{k}{i:<2} {len(y) / SR:.2f}s loud {loud(y):6.1f} (want {t}) peak {np.abs(y).max():.2f} drive {g:.1f}')
print(json.dumps(idx).replace('"', '').replace(' ', '')); print(total // 1024, 'KB,', len(used), 'recordings')
