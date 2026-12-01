import type {Locator,Page} from "@playwright/test";

export async function openDisclosure(scope:Page|Locator,selector:string){
 const details=scope.locator(selector);
 await details.locator(":scope > summary").waitFor();
 if((await details.getAttribute("open"))===null)
  await details.locator(":scope > summary").click();
}
