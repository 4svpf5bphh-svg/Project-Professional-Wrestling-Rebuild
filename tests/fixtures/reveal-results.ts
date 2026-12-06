import {expect,type Locator,type Page} from "@playwright/test";

/** Use the owner's actual reveal controls in journeys that need a full report. */
export async function revealAllOwnedResults(scope:Page|Locator){
 const next=scope.getByRole("button",{name:"Reveal next segment",exact:true});
 const after=scope.getByRole("button",{name:"After the Bell",exact:true});
 const entries=scope.locator(".ppw-result-entry");
 await expect(next.or(after)).toBeVisible();
 while(await next.isVisible()){
  const previous=await entries.count();
  await next.click();
  await entries.page().evaluate(()=>{
   document.querySelector<HTMLButtonElement>("dialog[data-broadcast-intro][open] .ppw-cinematic-skip")?.click();
  });
  await expect(entries).toHaveCount(previous+1);
 }
 await expect(after).toBeVisible();
}
