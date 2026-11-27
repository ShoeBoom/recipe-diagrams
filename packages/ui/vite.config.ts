// Builds the MCP app: the recipe diagram as one self-contained HTML file that the
// worker package embeds and hands to chat hosts as a `ui://` resource.
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import { viteSingleFile } from "vite-plugin-singlefile";
import solid from "vite-plugin-solid";

export default defineConfig({
  plugins: [solid(), tailwindcss(), viteSingleFile()],
  run: {
    tasks: {
      build: { command: "vp build" },
    },
  },
});
