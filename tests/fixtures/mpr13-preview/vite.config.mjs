import {fileURLToPath} from "node:url";
import {defineConfig} from "vite";

export default defineConfig({
 root:fileURLToPath(new URL(".",import.meta.url)),
 publicDir:fileURLToPath(new URL("../../../apps/web/public",import.meta.url)),
 build:{target:"es2022",outDir:"../../../dist/mpr13-preview",emptyOutDir:true},
});
