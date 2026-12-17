"""Run from repo root with Pillow. Compare one representative per image family."""
import base64, gzip, hashlib, json
from pathlib import Path
from PIL import Image, ImageOps, ImageStat

root = Path('development-hq/app')
snapshot = (root/'lib/image-inventory.js').read_text().split('"')[1]
rows = json.loads(gzip.decompress(base64.b64decode(snapshot)))['rows']
samples, pairs, skipped, exact, failures = [], [], [], {}, []
for row in rows:
    for name, size, prefix in row['variants']:
        path = Path('public'+name if name.startswith('/') else name)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        assert digest.startswith(prefix), f'Refresh inventory before comparison: {name}'
        exact.setdefault(digest, []).append(name)
    name, _, prefix = row['variants'][-1]
    path = Path('public'+name if name.startswith('/') else name)
    if path.suffix.lower()=='.svg' or row['section']=='Crosswords':
        skipped.append(name)
        continue
    try:
        with Image.open(path) as im:
            if path.stem.endswith('-thumb') or getattr(im,'is_animated',False):
                skipped.append(name)
                continue
            ratio = im.width/im.height
            rgba = ImageOps.exif_transpose(im).convert('RGBA')
            flat = Image.new('RGB',rgba.size,'white')
            flat.paste(rgba,mask=rgba.getchannel('A'))
            thumb = flat.resize((32,32),Image.Resampling.LANCZOS)
            # Reject low-detail thumbnails to avoid matching unrelated blank assets.
            if max(ImageStat.Stat(thumb).stddev)<8:
                skipped.append(name)
                continue
            gray = list(thumb.convert('L').resize((9,8)).tobytes())
            signature = sum(1<<i for i in range(72) if i%9!=8 and gray[i]>gray[i+1])
            pixels = thumb.tobytes()
    except OSError:
        failures.append(name)
        continue
    for other, aspect, bits, data in samples:
        if abs(ratio/aspect-1)>.05 or (signature^bits).bit_count()>8:
            continue
        error = sum(abs(a-b) for a,b in zip(pixels,data))/len(data)
        if error<=8:
            pairs.append([other,prefix])
    samples.append((prefix,ratio,signature,pixels))
result = dict(compared=len(samples),skipped=len(skipped),failures=failures,pairs=pairs,
              snapshot=hashlib.sha256(snapshot.encode()).hexdigest())
(root/'lib/image-matches.json').write_text(json.dumps(result,indent=2)+'\n')
print('Compared',len(samples),'Skipped',len(skipped),'Failures',failures,'Similar pairs',len(pairs),
      'Exact groups',sum(len(v)>1 for v in exact.values()))
print('Heavy',sum(any(v[1]>=500000 for v in r['variants']) for r in rows))
