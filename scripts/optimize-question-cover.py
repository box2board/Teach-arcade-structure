"""Prepare an already reviewed local source. Requires Pillow, never publishes."""
import argparse
import re
from pathlib import Path
from PIL import Image, ImageOps

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("id")
parser.add_argument("--focus", nargs=2, type=float, default=(.5, .5), metavar=("X","Y"))
parser.add_argument("--library", action="store_true", help="Prepare a general library asset outside the question catalog")
parser.add_argument('--gamma',type=float,default=1.0,help='Optional midtone lift for low-light photographs')
args = parser.parse_args()
if not 0.5 <= args.gamma <= 3:
    parser.error("Gamma must be between 0.5 and 3")
if not re.fullmatch("[a-z0-9-]+", args.id) or not all(0 <= n <= 1 for n in args.focus):
    parser.error("Use a lowercase slug and normalized crop coordinates")
folder = Path("public/assets/images/library" if args.library else "public/multiplayer/covers")
folder.mkdir(parents=True, exist_ok=True)
dest = folder / (args.id + ".webp")
with Image.open(args.source) as source:
    image = ImageOps.exif_transpose(source)
    if "transparency" in image.info or "A" in image.getbands():
        image = image.convert("RGBA")
        background = Image.new("RGB", image.size, "#f0f3f8")
        background.paste(image, mask=image.getchannel("A"))
        image = background
    else:
        image = image.convert("RGB")
    if image.width < 640 or image.height < 360:
        parser.error("Choose a larger source")
    crop = ImageOps.fit(image, (640, 360), Image.Resampling.LANCZOS, centering=tuple(args.focus))
    if args.gamma != 1:
        lut = [round(255 * (i / 255) ** (1 / args.gamma)) for i in range(256)]
        crop = crop.point(lut * 3)
    crop.info.clear()
    with dest.open("xb") as out:
        crop.save(out, "WEBP", quality=74, method=6)
print(dest, dest.stat().st_size, "bytes. Review crop and add registry record before committing.")
