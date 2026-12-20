import {expect,type Locator,type Page} from "@playwright/test";

const button=(scope:Page|Locator,name:string)=>scope.getByRole("button",{name,exact:true});

/** A new owner's opening is a billing, never a result. */
export async function startArena(scope:Page|Locator,capture?:(label:string)=>Promise<void>){
 const entries=scope.locator(".ppw-result-entry");
 await expect(button(scope,"Start show")).toBeVisible();
 await expect(entries).toHaveCount(0);
 await button(scope,"Start show").click();
 await entries.page().evaluate(()=>{
  document.querySelector<HTMLButtonElement>("dialog[data-broadcast-intro][open] .ppw-cinematic-skip")?.click();
 });
 const scene=scope.locator(".sd-arena.cinematic");
 await expect(scene).toBeVisible();
 await expect(entries).toHaveCount(0);
 if(capture){
  await expect(scene.locator("canvas")).toHaveCount(2);
  const entranceShot=scene.getByRole("img",{name:"Entrance stage",exact:true});
  const ringShot=scene.getByRole("img",{name:"Hard camera view of the full ring",exact:true});
  await expect(entranceShot).toBeVisible();
  await expect(ringShot).toBeVisible();
  await expect(entranceShot).toHaveAttribute("data-painted","true",{timeout:20_000});
  await expect(ringShot).toHaveAttribute("data-painted","true",{timeout:20_000});
  await capture("arena");
 }
 await button(scope,"Continue").click();
 // MPR12 3.1: when the opener is a PPV main event, its walkout comes first.
 const entrance=scope.locator(".ppv-main-entrance");
 await expect(button(scope,"Reveal result").or(entrance)).toBeVisible();
 if(await entrance.isVisible()){
  await expect(entries).toHaveCount(0);
  await button(scope,"Continue").click();
 }
 await expect(button(scope,"Reveal result")).toBeVisible();
 await expect(scope.locator(".bill")).toBeVisible();
 await expect(entries).toHaveCount(0);
 await expect(scope.locator("[data-winner],.moment,.ppw-ringside-slot")).toHaveCount(0);
 if(capture)await capture("billing");
}

export async function revealOwnedEntry(scope:Page|Locator){
 const next=button(scope,"Reveal next segment"),start=button(scope,"Start show"),reveal=button(scope,"Reveal result");
 const entries=scope.locator(".ppw-result-entry");
 await expect(start.or(next).or(reveal)).toBeVisible();
 const previous=await entries.count();
 if(await start.isVisible())await startArena(scope);
 else if(await next.isVisible()){
  await next.click();
  await entries.page().evaluate(()=>{
   document.querySelector<HTMLButtonElement>("dialog[data-broadcast-intro][open] .ppw-cinematic-skip")?.click();
  });
 }
 // MPR12 3.1: a PPV main event gets its own walkout before the bill.
 const walkout=button(scope,"Continue"),entrance=scope.locator(".ppv-main-entrance");
 await expect(reveal.or(entrance).or(entries.nth(previous))).toBeVisible();
 if(await entrance.isVisible()){
  await expect(entries).toHaveCount(previous);
  await walkout.click();
  await expect(reveal).toBeVisible();
 }
 if(await reveal.isVisible()){
  await expect(entries).toHaveCount(previous);
  await reveal.click();
 }
 await expect(entries).toHaveCount(previous+1);
}

/** Use the owner's actual reveal controls in journeys that need a full report. */
export async function revealAllOwnedResults(scope:Page|Locator){
 const next=button(scope,"Reveal next segment"),after=button(scope,"After the Bell");
 const start=button(scope,"Start show"),reveal=button(scope,"Reveal result");
 await expect(next.or(start).or(reveal).or(after)).toBeVisible();
 while(!(await after.isVisible()))await revealOwnedEntry(scope);
 await expect(after).toBeVisible();
}
