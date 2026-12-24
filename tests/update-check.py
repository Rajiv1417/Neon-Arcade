"""Presses Update inside the app on an emulator and waits for the newer build. Prints small screenshots into the log."""
import re, subprocess, sys, time, base64
PKG = 'com.rajiv.neonarcade'
def sh(*a, raw=False):
    r = subprocess.run(['adb', *a], capture_output=True); return r.stdout if raw else r.stdout.decode(errors='replace') + r.stderr.decode(errors='replace')
def ver(): m = re.search(r'versionCode=(\d+)', sh('shell', 'dumpsys', 'package', PKG)); return int(m[1]) if m else 0
n = 0
def shot(name):
    global n; n += 1; open('s.png', 'wb').write(sh('exec-out', 'screencap', '-p', raw=True))
    subprocess.run('convert s.png -resize 300x -quality 60 s.jpg', shell=True); print('SHOT', f'{n}_{name}', base64.b64encode(open('s.jpg', 'rb').read()).decode(), flush=True)
def ui(): sh('shell', 'uiautomator', 'dump', '/sdcard/u.xml'); return sh('shell', 'cat', '/sdcard/u.xml')
def find(pat, cls=''):
    for m in re.finditer(r'<node [^>]*>', ui()):
        t = re.search(r' text="([^"]*)"', m[0]); b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', m[0])
        if cls and cls not in m[0]: continue
        if t and b and re.fullmatch(pat, t[1], re.I): x1, y1, x2, y2 = map(int, b.groups()); return (x1 + x2) // 2, (y1 + y2) // 2
def tap(pat, wait=60, cls=''):
    end = time.time() + wait
    while time.time() < end:
        p = find(pat, cls)
        if p: sh('shell', 'input', 'tap', *map(str, p)); print('tapped', pat, p, flush=True); return True
        w = find('Wait')
        if w: sh('shell', 'input', 'tap', *map(str, w))
        time.sleep(1)
    shot('missing'); print(sh('logcat', '-d', '-s', 'Capacitor/Console:V', 'Capacitor/Plugin:V', 'chromium:V')[-3000:]); print('visible:', re.findall(r' text="([^"]+)"', ui())); sys.exit(f'{pat!r} never showed up')
subprocess.run('sudo apt-get install -y -q imagemagick >/dev/null 2>&1', shell=True)
sh('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')   # slow emulator: 'Launcher isn't responding'
print(sh('install', sys.argv[1]).strip()); old = ver(); print('installed build', old)
sh('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(8)
p = find('Update'); shot('banner'); tap('Update'); time.sleep(4); shot('after_update_tap')
# first time: Android's "install unknown apps" switch, then back into the app
tap('Allow from this source', 20); time.sleep(1); shot('switch'); sh('shell', 'input', 'keyevent', 'BACK'); time.sleep(2); shot('downloading')
def system_box(): # Android's own box, not our bar
    end = time.time() + 120
    while time.time() < end and not find('Do you want to update this app.*'): time.sleep(1)
    shot('system_box')
system_box(); sh('shell', 'input', 'tap', '540', '300'); time.sleep(2); shot('closed_by_mistake')   # a tap beside the box closes it
tap('Dobara', 20); system_box(); tap('Update', 20, 'packageinstaller'); print('confirmed by the system screen'); time.sleep(3); shot('installing')
end = time.time() + 90
while time.time() < end and ver() == old: time.sleep(2)
new = ver(); print('build now', new)
print('Downloads folder:', repr(sh('shell', 'ls', '/sdcard/Download')))
sh('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(6); shot('new_version')
print('crashes:', sh('logcat', '-d', '-b', 'crash')[-1500:])
print('PASSED' if new > old else 'FAILED'); sys.exit(0 if new > old else 1)
