"""Prepare an already reviewed local source. Requires Pillow, never publishes."""
import argparse
import re
from pathlib import Path
from PIL import Image, ImageOps

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("id")
parser.add_argument("--focus", nargs=2, type=float, default=(.5, .5), metavar=("X","Y"))
args = parser.parse_args()
if not re.fullmatch("[a-z0-9-]+", args.id) or not all(0 <= n <= 1 for n in args.focus):
    parser.error("Use a lowercase slug and normalized crop coordinates")
dest = Path("public/multiplayer/covers") / (args.id + ".webp")
with Image.open(args.source) as source:
    image = ImageOps.exif_transpose(source).convert("RGB")
    if image.width < 640 or image.height < 360:
        parser.error("Choose a larger source")
    crop = ImageOps.fit(image, (640, 360), Image.Resampling.LANCZOS, centering=tuple(args.focus))
    crop.info.clear()
    with dest.open("xb") as out:
        crop.save(out, "WEBP", quality=74, method=6)
print(dest, dest.stat().st_size, "bytes. Review crop and add registry record before committing.")
