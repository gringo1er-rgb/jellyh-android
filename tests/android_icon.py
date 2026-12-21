"""Checks the release APK uses a real Android adaptive launcher icon."""
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

apk = sys.argv[1]
sdk = Path(os.getenv('ANDROID_HOME', '/opt/android-sdk'))
aapt = sorted(sdk.glob('build-tools/*/aapt'))[-1]

def dump(*args):
    return subprocess.check_output([aapt, 'dump', *args], text=True)

badging = dump('badging', apk)
match = re.search(r"^application: .* icon='([^']+)'", badging, re.M)
assert match, 'Launcher icon missing from the package'
icon = match.group(1)
assert icon.endswith('.xml'), f'Launcher uses a bitmap instead of an adaptive icon: {icon}'
icon_xml = dump('xmltree', apk, icon)
for element in ('adaptive-icon', 'background', 'foreground'):
    assert f'E: {element} ' in icon_xml, f'Missing adaptive icon element: {element}'

with zipfile.ZipFile(apk) as archive:
    installed_assets = [name for name in archive.namelist() if name.endswith('/android.js')]
    assert len(installed_assets) == 1, 'Expected one Android web bootstrap'
    version_match = re.search(r"versionName='([^']+)'", badging)
    assert version_match, 'App version missing from the package'
    version = version_match.group(1)
    assert f"window.JELLYH_VERSION = '{version}'".encode() in archive.read(installed_assets[0])

print(f'Adaptive launcher icon with independent background and foreground, app version {version}: OK')
