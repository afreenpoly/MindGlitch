"""Offline Android smoke check using the emulator's accessibility hierarchy."""
import re
import subprocess
import time
from pathlib import Path
from xml.etree import ElementTree

def adb(*args):
    return subprocess.check_output(['adb', *args], timeout=20)

def screen(name):
    Path('build/' + name + '.png').write_bytes(adb('exec-out', 'screencap', '-p'))

def control(label):
    for _ in range(5):
        try:
            adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
            raw = adb('exec-out', 'cat', '/sdcard/ui.xml')
            Path('build/ui.xml').write_bytes(raw)
            for node in ElementTree.fromstring(raw).iter():
                if label in (node.get('text'), node.get('content-desc')):
                    print('Found', label, node.get('bounds'))
                    return [int(x) for x in re.findall(r'\d+', node.get('bounds'))]
        except (subprocess.SubprocessError, ElementTree.ParseError):
            pass
        time.sleep(1)
    raise AssertionError('Missing control ' + label)

def tap(label):
    left, top, right, bottom = control(label)
    adb('shell', 'input', 'tap', str((left + right) // 2), str((top + bottom) // 2))

try:
    control('Start game')
    screen('home')
    tap('Blue')
    control('Correct! The ink is blue.')
    tap('Start game')
    time.sleep(2)
    control('Pause')
    tap('Red')
    screen('playing')
    tap('Pause')
    control('Resume')
    screen('paused')
    tap('Quit game')
    tap('Difficult')
    control('How to read a card')
    screen('memory')
    print('Passed Android launch, practice, timer, answer, pause, quit and mode switch.')
finally:
    screen('last')
