import type {Page} from "@playwright/test";

export const revisionPath="**/api/session?view=revision";

export async function mockSignedSession(page:Page,session:{
 worldId:string;playerId:string;csrfToken:string;availablePromotions:unknown[];
 overview:{world:{year:number;week:number;revision:number};promotion:{id:string}};
 unseenLegendReveal?:boolean;
}){
 const {worldId,playerId,overview:{world,promotion}}=session;
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route(revisionPath,route=>route.fulfill({json:{
  worldId,playerId,promotionId:promotion.id,year:world.year,week:world.week,revision:world.revision,
 }}));
}
