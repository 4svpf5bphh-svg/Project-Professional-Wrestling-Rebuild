import { readFile, mkdir, writeFile } from 'node:fs/promises';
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
const embedded = {};
await mkdir(out, {recursive:true});
for (const path of paths) {
  const bytes = await readFile(resolve(publicDir, path));
  const target = resolve(out, 'media', path);
  await mkdir(dirname(target), {recursive:true});
  await writeFile(target, bytes);
  const mime = path.endsWith('.svg') ? 'image/svg+xml' : 'image/webp';
  embedded[path] = 'data:' + mime + ';base64,' + bytes.toString('base64');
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
const script = [fixtures,audio,arena,app].join('\n');
function page(assets) {
  return template.replace('<!-- STYLES -->', () => '<style>' + faces.join('') + css + '</style>')
    .replace('</html>', () => '<!-- Barlow Condensed licence\n'+fontLicense.replaceAll('--','- -')+'\n-->\n</html>')
    .replace('<!-- SCRIPT -->', () => '<script>\n"use strict";\nconst embedded = ' + JSON.stringify(assets) + ';\n' + script.replace(/<\/script/gi,'<\\/script') + '\n</script>');
}
await writeFile(resolve(out,'index.html'), page({}));
await writeFile(resolve(out,'arena-pulse-offline.html'), page(embedded));
console.log('Built 2 HTML entry points with ' + paths.length + ' approved assets in ' + out);
