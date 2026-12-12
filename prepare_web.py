import json
from pathlib import Path
import re
import shutil
import sys

source = Path(sys.argv[1]).resolve()
root = Path(__file__).resolve().parent
main = root / 'app/src/main'
assets = main / 'assets/client'
www = assets / 'www'
if assets.exists():
    shutil.rmtree(assets)
shutil.copytree(source / 'www', www)
for name in ('branding.css', 'icon.png', 'LICENSE'):
    shutil.copyfile(source / name, assets / name)
shutil.copyfile(source / 'web-source/LICENSE', assets / 'LICENSE-jellyfin-web')
shutil.copyfile(root/'mobile.css', assets/'mobile.css')
icon = main / 'res/drawable-nodpi/jellyh_brand.png'
icon.parent.mkdir(parents=True, exist_ok=True)
shutil.copyfile(source/'icon.png', icon)
p = www/'index.html'
html = p.read_text()
for pattern, replacement in (
    (r'<meta[^>]+http-equiv="Content-Security-Policy"[^>]*>', ''),
    (r'<script src="\$WEBAPIS/webapis/webapis\.js"></script>', ''),
    (r'<script>window\.appMode=.*?</script>', ''),
    (r'<script src="\.\./tizen\.js"(?:\s+defer(?:="")?)?></script>', '<script src="../android.js"></script>'),
    (r'<script[^>]+src="serviceworker\.js[^\"]*"[^>]*></script>', ''),
):
    html, count = re.subn(pattern, replacement, html, count=1)
    if count != 1:
        raise SystemExit(f'Shell marker missing: {pattern}')
html = html.replace('</head>', '<link rel="stylesheet" href="../mobile.css"></head>')
html = html.replace('JellyH TV', 'JellyH')
p.write_text(html)
shutil.copyfile(root/'android.js', assets/'android.js')
_m = re.search(r"versionName '([^']+)'", (root/'app'/'build.gradle').read_text())
with open(assets/'android.js', 'a', encoding='utf-8') as f:
    f.write("\nwindow.JELLYH_VERSION = '%s';\n" % (_m.group(1) if _m else '0.0.0'))
p = www/'config.json'
config = json.loads(p.read_text())
config['multiserver'] = True
config['plugins'] = [p for p in config['plugins'] if p not in ('chromecastPlayer/plugin', 'backdropScreensaver/plugin', 'logoScreensaver/plugin')]
assert config['servers'] == [], 'Do not bundle a server address'
p.write_text(json.dumps(config,indent=2) + '\n')
print(f'JellyH Android : {sum(p.is_file() for p in www.rglob("*"))} fichiers Web.')