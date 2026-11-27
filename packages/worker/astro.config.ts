// The site: a prerendered landing page plus the MCP server at /mcp, deployed as
// one Cloudflare Worker through the Astro adapter.
import cloudflare from "@astrojs/cloudflare";
import { defineConfig } from "astro/config";

export default defineConfig({
  // Stateless with no images: opt out of the KV session and Images bindings the
  // adapter would otherwise add.
  session: false,
  adapter: cloudflare({ imageService: "passthrough" }),
});
