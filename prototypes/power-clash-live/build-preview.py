"""Build the isolated Vercel preview in a fresh directory supplied as argv[1]."""
from pathlib import Path
import shutil, sys, json

root = Path(__file__).resolve().parent
out = Path(sys.argv[1])
out.mkdir(exist_ok=False)
(out / 'api').mkdir()
for asset in root.glob('*.webp'):
    shutil.copyfile(asset, out / asset.name)
server = (root / 'server.mjs').read_text()
prefix = server[:server.index('const server=createServer')]
ws = server[server.index('const wss='):server.index('server.listen(')]
ws = ws.replace("path:'/duel'", "path:'/api/duel'")
(out / 'api/duel.js').write_text(prefix + 'const server=createServer((req,res)=>res.writeHead(404).end());\n' + ws + 'export default server;\n')
client = (root / 'index.html').read_text().replace("location.host+'/duel'", "location.host+'/api/duel'")
(out / 'index.html').write_text(client)
(out / 'package.json').write_text(json.dumps({'private':True,'type':'module','dependencies':{'ws':'^8.18.3'}}))
(out / 'vercel.json').write_text(json.dumps({'functions':{'api/duel.js':{'maxDuration':300}},'regions':['iad1']}))
