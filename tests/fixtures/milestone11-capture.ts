import {mkdir} from "node:fs/promises";
import {join} from "node:path";
import {expect,type Locator,type Page} from "@playwright/test";
const evidence=process.env.PPW_M8_EVIDENCE;
export async function capture(page:Page,name:string,target?:Locator){
 if(!evidence)return;
 await mkdir(evidence,{recursive:true});
 const original=page.viewportSize()!;
 for(const width of [320,390,430,1280]){
  await page.setViewportSize({width,height:width>600?900:original.height});
  if(target)await target.scrollIntoViewIfNeeded();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:join(evidence,name+"-"+width+".png"),animations:"disabled"});
 }
 await page.setViewportSize(original);
}

