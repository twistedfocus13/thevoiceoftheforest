"""Native-resolution asset guard: run from repository root with Pillow installed."""
from pathlib import Path
from PIL import Image
import re
assets=Path("assets")
css=Path("css/journal-ui.css").read_text()
missing=[]; decoded=0; blanks=[]
for path in assets.rglob("*"):
    if path.suffix.lower() not in {".png",".jpg",".jpeg",".webp",".gif",".bmp",".ico",".avif"}: continue
    if path.stat().st_size==0 and path.parent == assets/"portraits/emo/bonsly":
        blanks.append(str(path));continue  # intentionally unprovided expressions, excluded from BABIES.bonsly.emo
    try:
        with Image.open(path) as im: im.verify()
        decoded+=1
    except Exception as e: missing.append((str(path),str(e)))
assert not missing, missing
assert "emo: ['Normal', 'Sad']" in Path("js/nursery.js").read_text()
for ref in set(re.findall(r'url\(["\']?\.\./(assets/winter/[^"\')]+)', css)):
    assert Path(ref.split("?")[0]).is_file(), ref
for name in ["guilds_native.webp","training_gym_native.webp","items_orbs_native.webp"]:
    with Image.open(assets/"winter"/name) as im:
        assert im.width>=1920 and im.height>=640 and abs(im.width/im.height-3)<.02,(name,im.size)
assert 'content:url("../assets/winter/guilds_native.webp")' in css
assert 'content:url("../assets/winter/items_orbs_native.webp")' in css
assert 'width:100%;height:auto;aspect-ratio:3 / 1;object-fit:contain;image-rendering:auto;' in css
assert 'content:url("../assets/winter/training_gym_native.webp?v=flat-grate")' in css
assert 'max-inline-size:960px;margin-inline:auto' in css
assert 'border-image:none;border-radius:11px' in css
assert 'animation:winter-hero-snow 16s linear infinite' in css
assert 'pointer-events:none;border-radius:inherit' in css
assert '0 480px,0 1080px' in css
assert 'body[data-page-hidden] #main .hero::before {animation-play-state:paused!important;}' in css
assert '#main .hero::before {animation:none!important;}' in css
print(f"PASS: {decoded} raster assets decode, {len(blanks)} known unused Bonsly expressions, winter CSS references and native banner sizes.")
