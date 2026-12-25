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

def control(label, prefix=False, unless=None):
    for _ in range(5):
        try:
            adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
            raw = adb('exec-out', 'cat', '/sdcard/ui.xml')
            Path('build/ui.xml').write_bytes(raw)
            for node in ElementTree.fromstring(raw).iter():
                labels = (node.get('text', ''), node.get('content-desc', ''))
                if unless and unless in labels:
                    return None
                if label in labels or (prefix and any(s.startswith(label) for s in labels)):
                    print('Found', label, node.get('bounds'))
                    return [int(x) for x in re.findall(r'\d+', node.get('bounds'))]
        except (subprocess.SubprocessError, ElementTree.ParseError):
            pass
        time.sleep(1)
    raise AssertionError('Missing control ' + label)

def tap(label):
    tap_bounds(control(label))

def tap_bounds(bounds):
    left, top, right, bottom = bounds
    adb('shell', 'input', 'tap', str((left + right) // 2), str((top + bottom) // 2))

def choose_part(part):
    control(f'Part {part} of 2', prefix=True)
    answers = {'Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Purple', 'Orange',
               'Circle', 'Triangle', 'Rectangle', 'Square', '1', '2', '3', '4'}
    choices = [[int(x) for x in re.findall(r'\d+', n.get('bounds'))]
               for n in ElementTree.parse('build/ui.xml').iter()
               if n.get('clickable') == 'true' and n.get('text') in answers]
    assert len(choices) == len(answers), 'Expected a single bank of choices'
    screen(f'zen-part-{part}')
    tap_bounds(choices[-1])

try:
    control('Start game')
    # On the Pixel 6 AVD the clock previously overlapped the title at y=42.
    assert control('MindGlitch home')[1] > 80, 'Status bar overlaps the home button'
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
    tap('Medium')
    tap('Red')
    control('Correct! The ink is red.')
    screen('medium')
    tap('Difficult')
    control('How to read a card')
    screen('memory')
    tap('Zen mode')
    choose_part(1)
    choose_part(2)
    # The two taps can be correct by chance. A perfect set advances by itself.
    next_set = control('Next set', unless='Set 2')
    if next_set:
        screen('review')
        tap_bounds(next_set)
    control('Set 2')
    control('Part 1 of 2', prefix=True)
    time.sleep(15)
    control('Time’s up', prefix=True)
    control('Next set')
    screen('timeout')
    tap('Finish')
    control('Zen session complete')
    tap('Change mode')
    tap('How to read a card')
    control('Inner shape')
    screen('guide')
    print('Passed Android safe area, launch, practice, timer, answer, pause, quit, mode switch, Zen parts, timeout, finish and guide.')
finally:
    screen('last')
