"""Build the isolated Vercel preview in a fresh directory supplied as argv[1]."""
from pathlib import Path
import shutil, sys
root = Path(__file__).resolve().parent
out = Path(sys.argv[1])
shutil.copytree(root / 'network', out)
for asset in root.glob('*.webp'):
    shutil.copyfile(asset, out / asset.name)
