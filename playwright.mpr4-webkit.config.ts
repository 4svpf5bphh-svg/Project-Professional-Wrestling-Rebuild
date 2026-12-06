import {defineConfig} from "@playwright/test";
import config from "./playwright.config.js";

export default defineConfig({
 ...config,
 testMatch:"mpr4-broadcast-intros.spec.ts",
 webServer:undefined,
 use:{...config.use,browserName:"webkit"},
});
