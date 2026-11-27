// Tasks for the site (Astro builds it; see astro.config.ts). Each one builds the UI
// package first, since /mcp embeds the UI's single HTML file.
import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      dev: { command: "astro dev", dependsOn: ["@recipe-diagrams/ui#build"], cache: false },
      build: { command: "astro build", dependsOn: ["@recipe-diagrams/ui#build"] },
      deploy: { command: "wrangler deploy", dependsOn: ["build"], cache: false },
      preview: { command: "wrangler preview", dependsOn: ["build"], cache: false },
    },
  },
});
