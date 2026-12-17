// Regenerate the camera plates with the same Three scene used for live playback.
import {chromium} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
import {build} from 'esbuild';
import sharp from 'sharp';
const bundle=await build({entryPoints:['venue.mjs'],bundle:true,format:'iife',globalName:'venueEngine',write:false});
const browser=await chromium.launch({executablePath:process.env.LAB_CHROMIUM,args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage();
  await page.setContent('<canvas></canvas>');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.addScriptTag({content:await readFile('fixtures.js','utf8')});
  for(const [name,style,weight] of [['bold','normal','700'],['extra-bold-italic','italic','800']]){
    const data=await readFile('fonts/barlow-'+name+'.woff2','base64');
    await page.evaluate(async ({data,style,weight})=>{
      const face=new FontFace('Barlow Condensed','url(data:font/woff2;base64,'+data+')',{style,weight});
      document.fonts.add(await face.load());
    },{data,style,weight});
  }
  await mkdir('plates',{recursive:true});
  for(const tier of [1,2,0]){
    for(const occupancy of [100,0]){
      await page.evaluate(({tier,occupancy})=>{
        window.live?.dispose();
        window.live=venueEngine.theatre(document.querySelector('canvas'),venues[tier],tier,occupancy,true);
      },{tier,occupancy});
      for(const angle of [0,1,2]){
        for(const part of occupancy===0?['room']:['room','ring']){
          if(part==='ring'&&angle===1)continue;
          const bytes=await page.evaluate(({angle,part})=>{
            live.draw(1600,1000,angle,0,part);
            return document.querySelector('canvas').toDataURL().split(',')[1];
          },{angle,part});
          const name=part==='ring'?'ring-'+tier+'-'+angle:tier+'-'+angle+'-'+occupancy;
          await sharp(Buffer.from(bytes,'base64')).webp({quality:89}).toFile('plates/'+name+'.webp');
          console.log(name);
        }
      }
    }
  }
} finally {await browser.close();}