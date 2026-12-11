import json
from pathlib import Path
import subprocess
import sys
import zipfile

apk = Path(sys.argv[1])
assert apk.is_file(), f'APK Android manquant : {apk}'
bin_dir = Path('/opt/android-sdk/build-tools/34.0.0')
meta = subprocess.check_output([bin_dir/'aapt', 'dump', 'badging', apk], text=True)
assert "name='app.jellyh.android'" in meta and "versionName='0.1.10'" in meta
assert "launchable-activity: name='app.jellyh.android.JellyHActivity'" in meta
subprocess.run([bin_dir/'apksigner','verify','--verbose',apk],check=True)
with zipfile.ZipFile(apk) as z:
    assert z.testzip() is None
    n = 'assets/client/'
    doc = z.read(n+'www/index.html').decode()
    assert '$WEBAPIS' not in doc and '../tizen.js' not in doc
    assert '../android.js' in doc and '../mobile.css' in doc
    assert 'height:100dvh' in z.read(n+'mobile.css').decode()
    assert any(b'.jhtv-home-solid' in z.read(f) for f in z.namelist() if f.startswith(n+'www/') and f.endswith('.css'))
    assert 'mobile-legacy' in z.read(n+'android.js').decode()
    cfg = json.loads(z.read(n+'www/config.json'))
    assert cfg['multiserver'] and cfg['servers']==[]
    assert all(x in z.namelist() for x in ('classes.dex',n+'LICENSE',n+'LICENSE-jellyfin-web',n+'www/main.jellyfin.bundle.js'))
print('APK signé, lanceur, bundle JellyH et licences : OK')
