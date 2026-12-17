import {build} from "esbuild";
import { cp, readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(root, '../../apps/web/public');
const out = resolve(process.argv[2] ?? resolve(root, 'dist'));
const read = name => readFile(resolve(root, name), 'utf8');
const [template, css, fixtures, audio, arena, app] = await Promise.all(
  ['index.template.html','lab.css','fixtures.js','audio.js','arena.js','lab.js'].map(read)
);
const paths = [...new Set(runInNewContext(fixtures + '\nstaticAssets'))].sort();
const direction=await read('direction.js');
const production=await read('production.js');
const styling=await read('direction.css');
paths.push(...['the-grand-stage','renegade-tv'].map(id=>'assets/mpr2-tv/'+id+'.jpg'),
  ...['boardroom','tournaments',...['industry-news','signing','departure','press-room','ratings-war','wire'].map(id=>'news-'+id)].map(id=>'branding/arena-pulse/legacy/'+id+'.webp'));

const packed={};
await mkdir(out, {recursive:true});
for (const path of paths) {
  const bytes = await readFile(resolve(publicDir, path));
  const target = resolve(out, 'media', path);
  await mkdir(dirname(target), {recursive:true});
  await writeFile(target, bytes);
  const mime=path.endsWith('.svg')?'svg+xml':path.endsWith('.jpg')?'jpeg':'webp';
  packed[path]='data:image/'+mime+';base64,'+bytes.toString('base64');
}
const faces = await Promise.all([
  ['barlow-bold.woff2',700,'normal'],['barlow-extra-bold-italic.woff2',800,'italic']
].map(async ([file,weight,style]) => {
  const bytes = await readFile(resolve(root,'fonts',file));
  return '@font-face{font-family:Barlow Condensed;src:url(data:font/woff2;base64,' +
    bytes.toString('base64') + ') format(woff2);font-weight:' + weight + ';font-style:' + style + ';font-display:swap}';
}));
const fontLicense = await readFile(resolve(root,'fonts/OFL.txt'),'utf8');
await writeFile(resolve(out,'font-license.txt'), fontLicense);
const script = [fixtures,audio,arena,direction,production,app].join('\n');
function page(assets) {
  return template.replace('<!-- STYLES -->', () => '<style>' + faces.join('') + css + styling + '</style>')
    .replace('</html>', () => '<!-- Barlow Condensed licence\n'+fontLicense.replaceAll('--','- -')+'\n-->\n</html>')
    .replace('<!-- SCRIPT -->', () => '<script>\n"use strict";\nconst embedded = ' + JSON.stringify(assets) + ';\n' + script.replace(/<\/script/gi,'<\\/script') + '\n</script>');
}
await writeFile(resolve(out,'index.html'), page({}));
await cp(resolve(root,'plates'),resolve(out,'plates'),{recursive:true});
await build({entryPoints:[resolve(root,'venue.mjs')],bundle:true,minify:true,format:'esm',outfile:resolve(out,'venue.js')});
await cp(resolve(root,'node_modules/three/LICENSE'),resolve(out,'three-license.txt'));
console.log('Built V2 with lazy Three.js and '+paths.length+' approved source assets');

for(const name of await readdir(resolve(root,'plates'))){
  const file='plates/'+name;
  packed[file]='data:image/webp;base64,'+await readFile(resolve(root,file),'base64');
}
const license=await read('node_modules/three/LICENSE');
const js=await readFile(resolve(out,'venue.js'),'utf8');
packed.engine='data:text/javascript;base64,'+Buffer.from('/*'+license+'*/\n'+js).toString('base64');
await writeFile(resolve(out,'arena-pulse-v2.html'),page(packed));
