// Run during the preview image build. Resolve browser-root imports against public/.
import {build} from 'esbuild';
import {resolve} from 'node:path';
await build({
  entryPoints:['public/dev/snow-day-visuals/game.js'],
  outfile:'public/dev/snow-day-visuals/classroom-game.js',
  bundle:true,format:'esm',minify:true,target:'es2020',
  plugins:[{name:'public-imports',setup(api){
    api.onResolve({filter:/^\/(assets|teach-arcade-visuals)\//},args=>({path:resolve('public','.'+args.path)}));
  }}]
});
const {readFile,writeFile}=await import('node:fs/promises');
const {gzipSync}=await import('node:zlib');
const bundle='public/dev/snow-day-visuals/classroom-game.js';
await writeFile(bundle+'.gz',gzipSync(await readFile(bundle)));
