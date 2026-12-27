"""Prepare a disposable local-only browser QA build; never serve a production config.
Usage: python tests/prepare-gaming-qa.py /tmp/votf-gaming-qa
Then python -m http.server 4173 --bind 127.0.0.1 --directory /tmp/votf-gaming-qa
Open http://127.0.0.1:4173/gaming-regression.html in a browser. It renders a JSON
test report; QA-only timers/random sources are used in selected test cases.
"""
from pathlib import Path
import shutil, sys
src=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]).resolve()
if out.exists() or out==src or src in out.parents: raise SystemExit("Use a new directory outside the source checkout")
out.mkdir(parents=True)
for name in ('assets','css','js','data'):
    shutil.copytree(src/name,out/name)
for name in ('manifest.webmanifest',):
    if (src/name).is_file(): shutil.copy2(src/name,out/name)
(out/'js/config.js').write_text("export const CONFIG={firebaseDbUrl:'',defaultTable:'QA-ONLY'};\n")
original=(src/'index.html').read_text()
csp='<meta http-equiv="Content-Security-Policy" content="default-src \'self\' data: blob:; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; connect-src \'self\'; img-src \'self\' data: blob:; media-src \'self\' blob:; font-src \'self\' data:; worker-src \'none\'">'
original=original.replace('<head>','<head>\n'+csp,1).replace('<script type="module" src="js/app.js','<script src="gaming-fixture.js"></script>\n<script type="module" src="js/app.js',1)
(out/'gaming-fixture.html').write_text(original)
shutil.copy2(src/'tests/gaming-fixture.js',out/'gaming-fixture.js')
shutil.copy2(src/'tests/gaming-browser.html',out/'gaming-regression.html')
print(f"Isolated fixture prepared: {out}")
